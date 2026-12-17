"""Identità (SEC-01), TLS verso un PostgreSQL gestito (DB-06) e chiavi generate per l'IdP."""
import json
import ssl
import time

import jwt
import pytest
from jwt.algorithms import RSAAlgorithm

from app.config import get_settings
from app.database import argomenti_connessione
from app.sicurezza import auth, iniziale


def test_argomenti_connessione():
    assert argomenti_connessione(None) == {} and argomenti_connessione("disable") == {}
    req = argomenti_connessione("require")["ssl"]
    assert req.verify_mode == ssl.CERT_NONE and not req.check_hostname
    full = argomenti_connessione("verify-full")["ssl"]
    assert full.verify_mode == ssl.CERT_REQUIRED and full.check_hostname
    with pytest.raises(ValueError):
        argomenti_connessione("prefer")


def test_genera_jwk_firma_e_verifica():
    jwk = iniziale.genera_jwk()
    assert jwk["kty"] == "RSA" and jwk["alg"] == "RS256" and set(jwk["key_ops"]) == {"sign", "verify"}
    privata = RSAAlgorithm.from_jwk(json.dumps(jwk))
    token = jwt.encode({"sub": "x"}, privata, algorithm="RS256", headers={"kid": jwk["kid"]})
    assert jwt.decode(token, privata.public_key(), algorithms=["RS256"])["sub"] == "x"
    assert iniziale.genera_jwk()["kid"] != jwk["kid"]


def test_chiavi_private_e_idempotenti(tmp_path, monkeypatch):
    monkeypatch.setattr(iniziale, "CHIAVI", tmp_path)
    iniziale.chiavi()
    prima = (tmp_path / "jwks.json").read_text()
    iniziale.chiavi()
    assert (tmp_path / "jwks.json").read_text() == prima  # non rigenera: i token emessi restano validi
    for f in ("jwks.json", "jwt-hs"):
        assert (tmp_path / f).stat().st_mode & 0o777 == 0o600


def test_utente_locale_ha_l_organizzazione_predefinita():
    u = auth.utente_locale()
    assert u.locale and u.id == "locale" and u.organizzazione == get_settings().organizzazione_predefinita


def test_token_porta_l_organizzazione(monkeypatch):
    jwk = iniziale.genera_jwk()
    privata = RSAAlgorithm.from_jwk(json.dumps(jwk))

    class Client:
        def get_signing_key_from_jwt(self, _):
            return type("K", (), {"key": privata.public_key()})()

    monkeypatch.setenv("AUTH_JWKS_URL", "http://idp/jwks")
    monkeypatch.setenv("AUTH_ISSUER", "http://auth:9999")
    monkeypatch.setenv("AUTH_AUDIENCE", "authenticated")
    get_settings.cache_clear()
    monkeypatch.setattr(auth, "_client", lambda url: Client())
    try:
        dati = {"sub": "u-1", "email": "a@b.it", "iss": "http://auth:9999", "aud": "authenticated",
                "exp": int(time.time()) + 60, "app_metadata": {"organizzazione": "acme"}}
        u = auth.verifica_token(jwt.encode(dati, privata, algorithm="RS256"))
        assert (u.id, u.organizzazione, u.locale) == ("u-1", "acme", False)
        del dati["app_metadata"]
        assert auth.verifica_token(jwt.encode(dati, privata, algorithm="RS256")).organizzazione is None
    finally:
        get_settings.cache_clear()
