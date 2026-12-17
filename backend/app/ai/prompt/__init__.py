"""Prompt versionati come file (AI-02): il testo sta in `<nome>.txt`, le variabili si riempiono con
LangChain Core (`PromptTemplate`, formato f-string: `{variabile}`, graffe letterali raddoppiate)."""
from functools import lru_cache
from pathlib import Path

from langchain_core.prompts import PromptTemplate

CARTELLA = Path(__file__).parent


@lru_cache
def _modello(nome: str) -> PromptTemplate:
    return PromptTemplate.from_template((CARTELLA / f"{nome}.txt").read_text(encoding="utf-8"))


def carica_prompt(nome: str, **valori) -> str:
    return _modello(nome).format(**valori)
