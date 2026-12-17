"""API del grafo del metamodello (DB-05): ricerca dei nodi, relazioni dirette, impatto e dipendenze."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.schemas.grafo import Impatto, Nodo, RiferimentoNonRisolto, SchedaNodo, TipoNodo
from app.services import grafo

router = APIRouter(prefix="/api/grafo", tags=["grafo"])


@router.get("/nodi", response_model=list[Nodo])
async def nodi(q: str = Query("", max_length=200), tipo: TipoNodo | None = None, db: AsyncSession = Depends(get_db)):
    return await grafo.cerca_nodi(db, q, tipo)


@router.get("/non-risolti", response_model=list[RiferimentoNonRisolto])
async def non_risolti(db: AsyncSession = Depends(get_db)):
    """Nomi scritti nei campi di relazione che non corrispondono a nessun nodo: dati da correggere."""
    return await grafo.non_risolti(db)


@router.get("/{tipo}/{id_}", response_model=SchedaNodo)
async def scheda(tipo: TipoNodo, id_: int, db: AsyncSession = Depends(get_db)):
    n = await grafo.nodo(db, tipo, id_)
    if not n:
        raise HTTPException(404, "nodo non trovato")
    return {"nodo": n, "relazioni": await grafo.relazioni(db, tipo, id_)}


@router.get("/{tipo}/{id_}/impatto", response_model=Impatto)
async def impatto(tipo: TipoNodo, id_: int, salti: int = Query(3, ge=1, le=grafo.SALTI_MASSIMI),
                  direzione: Literal["impatto", "dipendenze"] = "impatto", db: AsyncSession = Depends(get_db)):
    n = await grafo.nodo(db, tipo, id_)
    if not n:
        raise HTTPException(404, "nodo non trovato")
    return {"nodo": n, "direzione": direzione, "salti": salti,
            "nodi": await grafo.attraversa(db, tipo, id_, salti, direzione)}
