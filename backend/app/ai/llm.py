"""Client del modello linguistico: unico punto in cui si chiama il fornitore AI (componente MetamIA AI-04).

Versione adattata dalla sorgente canonica di seraFINANCE (`backend/app/ai/llm.py`):
- due livelli, «rapido» e «ragionamento», con il modello di ciascuno in configurazione;
- ogni chiamata lascia una traccia (tabella `tracce_ai`) con modello, token, costo, durata ed esito;
- tetto di spesa mensile: oltre il tetto le chiamate si fermano con `TettoSpesaRaggiunto`;
- con FORNITORE_AI=nessuno, o se il fornitore non risponde, `LLMNonDisponibile` fa scattare nei
  chiamanti il percorso deterministico (risposte di riserva), dichiarato come tale;
- `imposta_llm` sostituisce il client con uno finto nei test.

La chiave non entra mai in un prompt: la usa solo questo client. Nell'ambiente di sviluppo un proxy può
iniettarla: in quel caso basta un valore segnaposto.
"""
from __future__ import annotations

import json
import logging
import re
import time
from collections.abc import AsyncIterator
from datetime import datetime, timezone

from sqlalchemy import func, select

from app.config import get_settings

log = logging.getLogger(__name__)

# Prezzi indicativi per milione di token (USD, input/output) [STIMATO]: servono al tetto di spesa.
# Stessa tabella di seraFINANCE (listini riportati a novembre 2026, da verificare sul sito di OpenAI).
PREZZI = {
    "gpt-5.4": (2.50, 15.0),
    "gpt-5.4-mini": (0.75, 4.50),
    "gpt-5.4-nano": (0.20, 1.25),
}
USD_EUR = 0.92
LIVELLI = ("rapido", "ragionamento", "guardrail")


class LLMNonDisponibile(Exception):
    """Il fornitore è disattivato o non risponde: il chiamante usa il percorso deterministico."""


class TettoSpesaRaggiunto(LLMNonDisponibile):
    pass


def costo_eur(modello: str, tin: int, tout: int) -> float:
    base = next((k for k in sorted(PREZZI, key=len, reverse=True) if modello == k or modello.startswith(k + "-")), None)
    pin, pout = PREZZI.get(base, (1.0, 4.0)) if base else (1.0, 4.0)
    return round((tin * pin + tout * pout) / 1e6 * USD_EUR, 6)


def estrai_json(testo: str):
    """Il primo valore JSON (oggetto o lista) nel testo del modello."""
    testo = testo.strip()
    try:
        return json.loads(testo)
    except json.JSONDecodeError:
        m = re.search(r"(\[.*\]|\{.*\})", testo, re.S)
        if m:
            return json.loads(m.group(0))
        raise


class ClientLLM:
    """Implementazione OpenAI (fornitore comune a LeanO e seraFINANCE)."""

    def __init__(self):
        self._client = None
        self.ultimo_errore: str | None = None

    def modello(self, livello: str) -> str:
        s = get_settings()
        return {"rapido": s.modello_rapido, "ragionamento": s.modello_ragionamento, "guardrail": s.modello_guardrail}[livello]

    def disponibile(self) -> bool:
        return get_settings().fornitore_ai == "openai"

    def _openai(self):
        if self._client is None:
            from openai import AsyncOpenAI

            s = get_settings()
            self._client = AsyncOpenAI(api_key=s.openai_api_key or "sk-segnaposto", base_url=s.openai_base_url,
                                       timeout=s.timeout_llm_s, max_retries=1)
        return self._client

    async def spesa_mese(self) -> float:
        from app.database import AsyncSessionLocal
        from app.models.tracce import TracciaAI

        inizio = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        async with AsyncSessionLocal() as db:
            v = (await db.execute(select(func.coalesce(func.sum(TracciaAI.costo_eur), 0.0))
                                  .where(TracciaAI.creato_il >= inizio))).scalar()
        return float(v or 0.0)

    async def _traccia(self, funzione: str, modello: str, tin: int, tout: int, t0: float, esito: str):
        try:
            from app.database import AsyncSessionLocal
            from app.models.tracce import TracciaAI

            async with AsyncSessionLocal() as db:
                db.add(TracciaAI(funzione=funzione, modello=modello, token_in=tin, token_out=tout,
                                 costo_eur=costo_eur(modello, tin, tout), durata_ms=int((time.time() - t0) * 1000), esito=esito))
                await db.commit()
        except Exception as e:  # la traccia non deve mai far fallire la risposta
            log.warning("traccia AI non salvata: %s", e)

    async def _controlla(self, livello: str) -> str:
        if not self.disponibile():
            raise LLMNonDisponibile("fornitore AI disattivato (FORNITORE_AI=nessuno)")
        if await self.spesa_mese() >= get_settings().tetto_spesa_mensile_eur:
            raise TettoSpesaRaggiunto("tetto di spesa mensile raggiunto")
        return self.modello(livello)

    @staticmethod
    def _messaggi(sistema: str | None, utente: str | list[dict]) -> list[dict]:
        storia = utente if isinstance(utente, list) else [{"role": "user", "content": utente}]
        return ([{"role": "system", "content": sistema}] if sistema else []) + storia

    async def testo(self, livello: str, sistema: str | None, utente: str | list[dict], *, funzione: str,
                    max_token: int | None = None, formato_json: bool = False) -> str:
        modello = await self._controlla(livello)
        t0 = time.time()
        extra: dict = {"max_completion_tokens": max_token} if max_token else {}
        if formato_json:
            extra["response_format"] = {"type": "json_object"}
        try:
            r = await self._openai().chat.completions.create(model=modello, messages=self._messaggi(sistema, utente), **extra)
        except Exception as e:
            await self._traccia(funzione, modello, 0, 0, t0, "errore")
            self.ultimo_errore = str(e)
            raise LLMNonDisponibile(str(e)) from e
        u = r.usage
        await self._traccia(funzione, modello, u.prompt_tokens if u else 0, u.completion_tokens if u else 0, t0, "ok")
        return r.choices[0].message.content or ""

    async def json(self, livello: str, sistema: str | None, utente: str, *, funzione: str, max_token: int | None = None):
        """Risposta JSON già decodificata; un JSON non valido vale come modello non disponibile."""
        testo = await self.testo(livello, sistema, utente, funzione=funzione, max_token=max_token)
        try:
            return estrai_json(testo)
        except (json.JSONDecodeError, ValueError) as e:
            raise LLMNonDisponibile(f"risposta non in JSON: {e}") from e

    async def stream(self, livello: str, sistema: str | None, utente: str | list[dict], *, funzione: str,
                     max_token: int | None = None) -> AsyncIterator[str]:
        modello = await self._controlla(livello)
        t0 = time.time()
        tin = tout = 0
        extra: dict = {"max_completion_tokens": max_token} if max_token else {}
        try:
            s = await self._openai().chat.completions.create(
                model=modello, stream=True, stream_options={"include_usage": True},
                messages=self._messaggi(sistema, utente), **extra)
            async for ch in s:
                if ch.usage:
                    tin, tout = ch.usage.prompt_tokens, ch.usage.completion_tokens
                if ch.choices and ch.choices[0].delta and ch.choices[0].delta.content:
                    yield ch.choices[0].delta.content
        except Exception as e:
            await self._traccia(funzione, modello, tin, tout, t0, "errore")
            self.ultimo_errore = str(e)
            raise LLMNonDisponibile(str(e)) from e
        await self._traccia(funzione, modello, tin, tout, t0, "ok")


_llm: ClientLLM | None = None


def llm() -> ClientLLM:
    global _llm
    if _llm is None:
        _llm = ClientLLM()
    return _llm


def imposta_llm(client) -> None:
    """Per i test: un client finto con la stessa interfaccia (None ripristina quello vero)."""
    global _llm
    _llm = client
