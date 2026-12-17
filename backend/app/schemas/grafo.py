"""Contratti delle API del grafo del metamodello (DB-05)."""
from typing import Literal

from pydantic import BaseModel

TipoNodo = Literal["applicazione", "tecnologia", "infrastruttura", "farm", "macchina", "capability", "componente"]


class Nodo(BaseModel):
    tipo: TipoNodo
    id: int
    etichetta: str


class Relazione(BaseModel):
    relazione: str
    verso: Literal["uscente", "entrante"]
    nodo: Nodo


class SchedaNodo(BaseModel):
    nodo: Nodo
    relazioni: list[Relazione]


class NodoRaggiunto(Nodo):
    distanza: int
    via: str
    percorso: list[str]  # etichette dal nodo di partenza a questo


class Impatto(BaseModel):
    nodo: Nodo
    direzione: Literal["impatto", "dipendenze"]
    salti: int
    nodi: list[NodoRaggiunto]


class RiferimentoNonRisolto(BaseModel):
    da: Nodo
    campo: str
    nome: str
