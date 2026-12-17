"""Autenticazione JWT/JWKS, intestazioni, CORS, limiti, input ostili e audit append-only."""
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt.algorithms import RSAAlgorithm
from sqlalchemy import text

from app.config import get_settings
from app.sicurezza import auth


@pytest.fixture
def idp(monkeypatch):
    """IdP di prova: chiave RSA e JWKS servito da un server HTTP locale (PyJWKClient accetta solo http/https)."""
    chiave = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(RSAAlgorithm.to_jwk(chiave.public_key()))
    jwk.update(kid="prova", use="sig", alg="RS256")
    corpo = json.dumps({"keys": [jwk]}).encode()

    class Jwks(BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(corpo)

        def log_message(self, *a):
            pass

    server = HTTPServer(("127.0.0.1", 0), Jwks)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setenv("AUTH_JWKS_URL", f"http://127.0.0.1:{server.server_port}/jwks.json")
    monkeypatch.setenv("AUTH_ISSUER", "https://idp.prova")
    monkeypatch.setenv("AUTH_AUDIENCE", "arkimede")
    get_settings.cache_clear()
    auth._jwks.clear()

    def token(**sovrascrivi):
        dati = {"sub": "utente-1", "email": "a@b.it", "iss": "https://idp.prova", "aud": "arkimede", "exp": int(time.time()) + 300}
        dati.update(sovrascrivi)
        return jwt.encode(dati, chiave, algorithm="RS256", headers={"kid": "prova"})
    yield token
    server.shutdown()
    get_settings.cache_clear()
    auth._jwks.clear()


async def test_senza_idp_modalita_locale_dichiarata(client):
    assert (await client.get("/health/sicurezza")).json() == {"autenticazione": "locale", "fornitore_ai": "nessuno"}
    assert (await client.get("/api/applications")).status_code == 200


async def test_con_idp_serve_un_token_valido(client, idp):
    assert (await client.get("/health")).status_code == 200  # pubblica
    assert (await client.get("/api/applications")).status_code == 401
    assert (await client.get("/api/applications", headers={"Authorization": "Bearer " + idp()})).status_code == 200
    for cattivo in (idp(exp=int(time.time()) - 10), idp(aud="altro"), idp(iss="https://falso"), "abc.def.ghi"):
        assert (await client.get("/api/applications", headers={"Authorization": "Bearer " + cattivo})).status_code == 401
    falso = jwt.encode({"sub": "x", "exp": int(time.time()) + 60}, "segreto", algorithm="HS256", headers={"kid": "prova"})
    assert (await client.get("/api/applications", headers={"Authorization": "Bearer " + falso})).status_code == 401


async def test_intestazioni_e_cors(client):
    r = await client.get("/api/farms", headers={"Origin": "https://sito-estraneo.example"})
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in r.headers["content-security-policy"]
    assert "access-control-allow-origin" not in r.headers
    r = await client.get("/api/farms", headers={"Origin": "http://localhost:3001"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:3001"


async def test_raffica_produce_429(client):
    stati = [(await client.get("/api/settings", headers={"X-Forwarded-For": "10.9.9.9"})).status_code for _ in range(60)]
    assert 429 in stati and stati[0] == 200
    assert (await client.get("/api/settings", headers={"X-Forwarded-For": "10.9.9.10"})).status_code == 200


async def test_input_ostili_senza_500(client):
    for p in ["/api/applications?id=abc", "/api/machines?farmId=../../etc/passwd&limit=999999999",
              "/api/applications?search=%27%20or%201=1--", "/api/changelogs?entity_type=x%27", "/api/snapshots/abc/restore",
              "/api/logo/..%2F..%2Fetc"]:
        r = await client.post(p) if p.endswith("restore") else await client.get(p)
        assert r.status_code < 500, p
    # la ricerca con caratteri jolly e apici resta un testo, non SQL
    assert (await client.get("/api/applications", params={"search": "' or '1'='1"})).json() == []


async def test_file_troppo_grandi_rifiutati(client):
    grande = b"x" * (10 * 1024 * 1024 + 10)
    r = await client.post("/api/solution-architect/excel/upload", files={"file": ("a.xlsx", grande)})
    assert r.status_code == 413
    r = await client.post("/api/parse-document", files={"file": ("a.txt", b"x" * (5 * 1024 * 1024 + 10))})
    assert r.status_code == 400 and r.json()["error"] == "File troppo grande"


async def test_audit_append_only(client):
    from app.database import engine

    r = await client.post("/api/snapshots", json={"data": {"applications": []}, "changesCount": 0, "description": "audit"})
    assert r.status_code == 201
    async with engine.connect() as c:
        ultimo = (await c.execute(text("select utente, metodo, percorso, stato from audit_log order by id desc limit 1"))).one()
        assert tuple(ultimo) == ("locale", "POST", "/api/snapshots", 201)
        for sql in ("update audit_log set stato = 0", "delete from audit_log", "truncate audit_log"):
            with pytest.raises(Exception, match="append-only"):
                async with c.begin_nested():
                    await c.execute(text(sql))
    await engine.dispose()
    await client.delete(f"/api/snapshots?id={r.json()['id']}")
