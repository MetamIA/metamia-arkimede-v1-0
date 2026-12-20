"""Preparazione dell'istanza (servizi «preparazione» e «utenti» del docker-compose).

  python -m app.sicurezza.iniziale prepara   con il ruolo proprietario del database (DATABASE_URL), prima di tutto:
      - database e ruoli di Supabase Auth (database «auth», ruolo supabase_auth_admin, ruolo postgres richiesto
        dalle sue migrazioni);
      - migrazioni Alembic e dati di esempio (dove il prodotto li carica fuori dalle migrazioni);
      - accesso del ruolo applicativo (APP_DB_RUOLO) con APP_DB_PASSWORD: il backend gira con questo ruolo,
        soggetto alla Row Level Security;
      - chiave RS256 dell'IdP in CHIAVI_DIR/jwks.json, generata una volta sola e mai copiata altrove.
  python -m app.sicurezza.iniziale utenti    dopo l'avvio di Supabase Auth: crea il primo utente (PRIMO_UTENTE_*)
      con l'API di amministrazione, firmando un token di servizio con la chiave privata, e gli dà accesso ai dati.
      Se PRIMO_UTENTE_PASSWORD è vuota ne genera una e la scrive in CHIAVI_DIR/primo-utente.txt (letta dagli script
      di avvio, mai stampata nei log).

Ogni passo è idempotente: si può rieseguire a ogni avvio. Le operazioni specifiche del prodotto (chi vede cosa)
sono in app/sicurezza/accesso.py.
"""
from __future__ import annotations

import asyncio
import base64
import json
import os
import secrets
import subprocess
import sys
import time
import uuid
from pathlib import Path

import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt.algorithms import RSAAlgorithm
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.config import get_settings
from app.database import argomenti_connessione
from app.sicurezza import accesso

CHIAVI = Path(os.environ.get("CHIAVI_DIR", "/chiavi"))
AUTH_URL = os.environ.get("AUTH_URL", "http://auth:9999").rstrip("/")


def _env(nome: str, predefinito: str | None = None) -> str:
    v = os.environ.get(nome) or predefinito
    if not v:
        sys.exit(f"variabile {nome} mancante")
    return v


def _scrivi_privato(percorso: Path, contenuto: str) -> None:
    percorso.write_text(contenuto)
    percorso.chmod(0o600)


def _b64(n: int) -> str:
    return base64.urlsafe_b64encode(n.to_bytes((n.bit_length() + 7) // 8, "big")).rstrip(b"=").decode()


def genera_jwk() -> dict:
    """Chiave RSA 3072 nel formato di GOTRUE_JWT_KEYS: firma e verifica, con kid."""
    k = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    n, p = k.private_numbers(), k.private_numbers().public_numbers
    return {"kty": "RSA", "kid": str(uuid.uuid4()), "alg": "RS256", "use": "sig", "key_ops": ["sign", "verify"],
            "n": _b64(p.n), "e": _b64(p.e), "d": _b64(n.d), "p": _b64(n.p), "q": _b64(n.q),
            "dp": _b64(n.dmp1), "dq": _b64(n.dmq1), "qi": _b64(n.iqmp)}


def chiavi() -> None:
    CHIAVI.mkdir(parents=True, exist_ok=True)
    if not (CHIAVI / "jwks.json").exists():
        _scrivi_privato(CHIAVI / "jwks.json", json.dumps([genera_jwk()]))
        print("chiave RS256 dell'IdP generata")
    if not (CHIAVI / "jwt-hs").exists():  # GoTrue la richiede anche se firma con RS256
        _scrivi_privato(CHIAVI / "jwt-hs", secrets.token_hex(32))


def _url_database(nome_db: str) -> str:
    base, _, _ = get_settings().database_url.rpartition("/")
    return f"{base}/{nome_db}"


async def database_auth(motore) -> None:
    password = _env("AUTH_DB_PASSWORD")
    async with motore.connect() as c:
        c = await c.execution_options(isolation_level="AUTOCOMMIT")
        if not (await c.execute(text("select 1 from pg_roles where rolname = 'postgres'"))).scalar():
            await c.execute(text("create role postgres nologin"))
        if not (await c.execute(text("select 1 from pg_roles where rolname = 'supabase_auth_admin'"))).scalar():
            await c.execute(text("create role supabase_auth_admin login createrole"))
        # ALTER ROLE non accetta parametri: la stringa la quota il server (format %L), non il codice
        istruzione = (await c.execute(text("select format('alter role supabase_auth_admin password %L', cast(:p as text))"),
                                      {"p": password})).scalar_one()
        await c.exec_driver_sql(istruzione)
        if not (await c.execute(text("select 1 from pg_database where datname = 'auth'"))).scalar():
            await c.execute(text("create database auth owner supabase_auth_admin"))
    m_auth = create_async_engine(_url_database("auth"), connect_args=argomenti_connessione(get_settings().database_ssl))
    async with m_auth.begin() as c:
        await c.execute(text("create schema if not exists auth authorization supabase_auth_admin"))
    await m_auth.dispose()


async def ruolo_applicativo(motore) -> None:
    ruolo, password = _env("APP_DB_RUOLO"), _env("APP_DB_PASSWORD")
    async with motore.begin() as c:
        # il ruolo lo crea la migrazione (con i permessi); qui riceve solo accesso e password
        istruzione = (await c.execute(text("select format('alter role %I login password %L', cast(:r as text), cast(:p as text))"),
                                      {"r": ruolo, "p": password})).scalar_one()
        await c.exec_driver_sql(istruzione)


async def prepara() -> None:
    chiavi()
    s = get_settings()
    motore = create_async_engine(s.database_url, connect_args=argomenti_connessione(s.database_ssl))
    await database_auth(motore)
    subprocess.run(["alembic", "upgrade", "head"], check=True)
    await accesso.dati_esempio()
    await ruolo_applicativo(motore)
    async with motore.begin() as c:
        await accesso.dopo_preparazione(c)
    if hasattr(accesso, "indicizza_esempi"):  # parte specifica facoltativa del prodotto
        await accesso.indicizza_esempi(motore)
    await motore.dispose()
    print("preparazione completata")


def token_servizio() -> str:
    jwk = json.loads((CHIAVI / "jwks.json").read_text())[0]
    adesso = int(time.time())
    return jwt.encode({"role": "service_role", "sub": "preparazione", "iat": adesso, "exp": adesso + 300},
                      RSAAlgorithm.from_jwk(json.dumps(jwk)), algorithm="RS256", headers={"kid": jwk["kid"]})


async def utenti() -> None:
    email = _env("PRIMO_UTENTE_EMAIL", "admin@metamia.local").strip().lower()
    org = os.environ.get("PRIMO_UTENTE_ORGANIZZAZIONE") or get_settings().organizzazione_predefinita
    async with httpx.AsyncClient(base_url=AUTH_URL, timeout=10) as h:
        for _ in range(60):
            try:
                if (await h.get("/health")).status_code == 200:
                    break
            except httpx.HTTPError:
                pass
            await asyncio.sleep(1)
        auth = {"Authorization": f"Bearer {token_servizio()}"}
        r = await h.get("/admin/users", params={"per_page": 1000}, headers=auth)
        r.raise_for_status()
        esistente = next((u for u in r.json().get("users", []) if (u.get("email") or "").lower() == email), None)
        if esistente:
            print(f"primo utente già presente: {email}")
            uid = esistente["id"]
        else:
            password = os.environ.get("PRIMO_UTENTE_PASSWORD") or secrets.token_urlsafe(18)
            r = await h.post("/admin/users", headers=auth, json={"email": email, "password": password, "email_confirm": True,
                                                                  "app_metadata": {"organizzazione": org}})
            if r.status_code >= 400:
                sys.exit(f"creazione del primo utente non riuscita: HTTP {r.status_code} {r.text[:200]}")
            uid = r.json()["id"]
            if not os.environ.get("PRIMO_UTENTE_PASSWORD"):
                _scrivi_privato(CHIAVI / "primo-utente.txt", f"{email}\n{password}\n")
                print(f"primo utente creato: {email} (password generata in {CHIAVI / 'primo-utente.txt'})")
            else:
                print(f"primo utente creato: {email}")
    s = get_settings()
    motore = create_async_engine(s.database_url, connect_args=argomenti_connessione(s.database_ssl))
    async with motore.begin() as c:
        await accesso.primo_utente(c, uid, org)
    await motore.dispose()


if __name__ == "__main__":
    comando = sys.argv[1] if len(sys.argv) > 1 else ""
    if comando not in ("prepara", "utenti"):
        sys.exit("uso: python -m app.sicurezza.iniziale prepara|utenti")
    asyncio.run(prepara() if comando == "prepara" else utenti())
