"""Configurazione: una variabile vuota nel .env (come in .env.example) vale come non impostata."""
from app.config import Settings


def test_variabili_vuote_valgono_come_non_impostate(monkeypatch):
    # con «OPENAI_BASE_URL=» il client OpenAI riceveva l'indirizzo "" e ogni chiamata falliva con «Connection error»
    monkeypatch.setenv("OPENAI_BASE_URL", "")
    monkeypatch.setenv("AUTH_JWKS_URL", "")
    s = Settings(_env_file=None)
    assert s.openai_base_url is None
    assert s.auth_jwks_url is None


def test_variabile_valorizzata_resta(monkeypatch):
    monkeypatch.setenv("OPENAI_BASE_URL", "http://127.0.0.1:4010/v1")
    assert Settings(_env_file=None).openai_base_url == "http://127.0.0.1:4010/v1"
