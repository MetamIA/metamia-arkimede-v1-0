"""Configurazione comune dei test: fornitore AI spento di default e modello finto quando serve.

I test di integrazione e di sicurezza usano il database indicato da DATABASE_URL (PostgreSQL 18, migrato con
`alembic upgrade head`, che carica anche i dati di esempio); se non è raggiungibile vengono saltati.
"""
import os

os.environ.setdefault("FORNITORE_AI", "nessuno")

import pytest  # noqa: E402

from app.ai import llm as modulo_llm  # noqa: E402


class LLMFinto:
    """Stessa interfaccia di ClientLLM: risposte scritte dal test, nessuna rete."""

    def __init__(self, testo: str = "", json_=None, errore: Exception | None = None):
        self._testo, self._json, self._errore, self.chiamate = testo, json_, errore, []

    def disponibile(self):
        return True

    async def testo(self, livello, sistema, utente, **kw):
        self.chiamate.append((livello, kw.get("funzione")))
        self.utente = utente
        if self._errore:
            raise self._errore
        return self._testo

    async def json(self, livello, sistema, utente, **kw):
        self.chiamate.append((livello, kw.get("funzione")))
        if self._errore:
            raise self._errore
        return self._json

    async def stream(self, livello, sistema, utente, **kw):
        self.chiamate.append((livello, kw.get("funzione")))
        self.sistema, self.utente = sistema, utente
        if self._errore:
            raise self._errore
        for parola in self._testo.split(" "):
            yield parola + " "


@pytest.fixture
def llm_finto():
    def imposta(**kw):
        f = LLMFinto(**kw)
        modulo_llm.imposta_llm(f)
        return f
    yield imposta
    modulo_llm.imposta_llm(None)
