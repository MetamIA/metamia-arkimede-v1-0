"""Autenticazione (SEC-01): verifica del JWT dell'IdP con PyJWT e la sua chiave pubblica (JWKS).

- Con AUTH_JWKS_URL impostata ogni richiesta alle API deve portare `Authorization: Bearer <jwt>` firmato
  da una chiave del JWKS, non scaduto e, se configurati, con issuer (AUTH_ISSUER) e audience (AUTH_AUDIENCE)
  attesi. Altrimenti 401.
- Senza AUTH_JWKS_URL l'app gira in **modalità locale**: un solo utente, «locale», come prima dell'adozione.
  È dichiarato in /health (`autenticazione: "locale"`) e in docs/sicurezza.md: va usata solo su questo PC
  (le porte del compose sono legate a 127.0.0.1).

La verifica è centralizzata qui: i router non leggono token, usano `utente_corrente` o `request.state.utente`.
"""
from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass

import jwt
from fastapi import HTTPException, Request
from jwt import PyJWKClient

from app.config import get_settings

ALGORITMI = ["RS256", "RS384", "RS512", "ES256", "ES384", "PS256"]  # mai «none» né HS* con chiave pubblica
PUBBLICI = ("/health", "/health/sicurezza")


@dataclass(frozen=True)
class Utente:
    id: str
    email: str | None = None
    locale: bool = False
    # organizzazione dell'utente (app_metadata del token, scritto solo dall'IdP con la chiave di servizio)
    organizzazione: str | None = None


def utente_locale() -> Utente:
    """L'unico utente della modalità locale: appartiene all'organizzazione predefinita (ORGANIZZAZIONE_PREDEFINITA)."""
    return Utente(id="locale", locale=True, organizzazione=get_settings().organizzazione_predefinita)


# utente della richiesta in corso: lo legge app/sicurezza/rls.py per impostare l'identità della transazione
UTENTE: ContextVar[Utente | None] = ContextVar("utente", default=None)
_jwks: dict[str, PyJWKClient] = {}


def modalita() -> str:
    return "jwt" if get_settings().auth_jwks_url else "locale"


def _client(url: str) -> PyJWKClient:
    if url not in _jwks:
        _jwks[url] = PyJWKClient(url, cache_keys=True, lifespan=600)
    return _jwks[url]


def verifica_token(token: str) -> Utente:
    s = get_settings()
    try:
        chiave = _client(s.auth_jwks_url).get_signing_key_from_jwt(token)
        dati = jwt.decode(token, chiave.key, algorithms=ALGORITMI, audience=s.auth_audience, issuer=s.auth_issuer,
                          options={"require": ["exp", "sub"], "verify_aud": bool(s.auth_audience)})
    except jwt.PyJWTError as e:
        raise HTTPException(status_code=401, detail="token non valido", headers={"WWW-Authenticate": "Bearer"}) from e
    meta = dati.get("app_metadata") if isinstance(dati.get("app_metadata"), dict) else {}
    org = meta.get("organizzazione")
    return Utente(id=str(dati["sub"]), email=dati.get("email"), organizzazione=str(org) if org else None)


def autentica(request: Request) -> Utente:
    """Utente della richiesta; solleva 401 se l'autenticazione è attiva e manca un token valido."""
    if modalita() == "locale" or request.url.path in PUBBLICI or request.method == "OPTIONS":
        return utente_locale()
    h = request.headers.get("authorization", "")
    if not h.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="autenticazione richiesta", headers={"WWW-Authenticate": "Bearer"})
    return verifica_token(h[7:].strip())


async def utente_corrente(request: Request) -> Utente:
    """Dipendenza FastAPI registrata su tutta l'app: lascia l'utente in request.state per audit e log."""
    u = autentica(request)
    request.state.utente = u
    UTENTE.set(u)
    return u
