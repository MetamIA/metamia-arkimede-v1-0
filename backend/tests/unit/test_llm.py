"""Fabbrica LLM (app/ai/llm.py): costi, JSON, fornitore spento, tracce e tetto di spesa senza rete."""
import pathlib
from types import SimpleNamespace

import pytest

from app.ai import llm as m


def test_costo_per_modello_e_suffisso_di_versione():
    assert m.costo_eur("gpt-5.4-mini", 1_000_000, 0) == round(0.75 * m.USD_EUR, 6)
    assert m.costo_eur("gpt-5.4-mini-2026-03-17", 0, 1_000_000) == round(4.50 * m.USD_EUR, 6)
    assert m.costo_eur("gpt-5.4-nano", 1_000_000, 1_000_000) == round((0.20 + 1.25) * m.USD_EUR, 6)


def test_estrai_json_da_testo_con_contorno():
    assert m.estrai_json('ecco: [{"a": 1}] fine') == [{"a": 1}]
    assert m.estrai_json('{"esito": "consentito"}') == {"esito": "consentito"}


async def test_fornitore_spento_solleva_llm_non_disponibile(monkeypatch):
    monkeypatch.setenv("FORNITORE_AI", "nessuno")
    m.get_settings.cache_clear()
    c = m.ClientLLM()
    with pytest.raises(m.LLMNonDisponibile):
        await c.testo("rapido", None, "ciao", funzione="prova")
    m.get_settings.cache_clear()


class _Pezzo(SimpleNamespace):
    pass


class _OpenAIFinto:
    """Imita AsyncOpenAI.chat.completions.create in modalità stream e normale."""

    def __init__(self):
        self.parametri = None
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self.create))

    async def create(self, **kw):
        self.parametri = kw
        if kw.get("stream"):
            async def gen():
                for t in ("Ciao", " mondo"):
                    yield _Pezzo(usage=None, choices=[_Pezzo(delta=_Pezzo(content=t))])
                yield _Pezzo(usage=_Pezzo(prompt_tokens=10, completion_tokens=2), choices=[])
            return gen()
        return _Pezzo(usage=_Pezzo(prompt_tokens=5, completion_tokens=3), choices=[_Pezzo(message=_Pezzo(content='[{"x": 1}]'))])


async def test_stream_e_json_passano_dal_client_openai_e_tracciano(monkeypatch):
    monkeypatch.setenv("FORNITORE_AI", "openai")
    m.get_settings.cache_clear()
    c = m.ClientLLM()
    finto = _OpenAIFinto()
    c._client = finto
    tracce = []

    async def spesa():
        return 0.0

    async def traccia(funzione, modello, tin, tout, t0, esito):
        tracce.append((funzione, modello, tin, tout, esito))

    monkeypatch.setattr(c, "spesa_mese", spesa)
    monkeypatch.setattr(c, "_traccia", traccia)
    testo = "".join([t async for t in c.stream("rapido", "sistema", "domanda", funzione="chat", max_token=100)])
    assert testo == "Ciao mondo"
    assert finto.parametri["model"] == "gpt-5.4-mini" and finto.parametri["max_completion_tokens"] == 100
    assert finto.parametri["messages"][0] == {"role": "system", "content": "sistema"}
    assert await c.json("ragionamento", None, "x", funzione="solution_architect") == [{"x": 1}]
    assert tracce == [("chat", "gpt-5.4-mini", 10, 2, "ok"), ("solution_architect", "gpt-5.4-mini", 5, 3, "ok")]
    m.get_settings.cache_clear()


async def test_tetto_di_spesa_ferma_le_chiamate(monkeypatch):
    monkeypatch.setenv("FORNITORE_AI", "openai")
    monkeypatch.setenv("TETTO_SPESA_MENSILE_EUR", "1")
    m.get_settings.cache_clear()
    c = m.ClientLLM()

    async def spesa():
        return 1.5

    monkeypatch.setattr(c, "spesa_mese", spesa)
    with pytest.raises(m.TettoSpesaRaggiunto):
        await c.testo("rapido", None, "x", funzione="prova")
    m.get_settings.cache_clear()


def test_nessun_client_creato_fuori_dalla_fabbrica():
    radice = pathlib.Path(__file__).resolve().parents[2] / "app"
    for f in radice.rglob("*.py"):
        if f.name == "llm.py" and f.parent.name == "ai":
            continue
        testo = f.read_text()
        assert "AsyncOpenAI(" not in testo and "OpenAI(" not in testo and "anthropic" not in testo.lower(), f
