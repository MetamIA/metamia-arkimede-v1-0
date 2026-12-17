"""Capability map, impostazioni e loghi delle tecnologie.

Porta di src/app/api/{capabilities,settings,logo/[identifier]}. La capability map di partenza (99 voci) è in
app/seed/dati/capabilities.json, i domini noti per i loghi in app/seed/dati/domini-logo.json.
"""
import json as _json
import re
from pathlib import Path

from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy import delete, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.comune import json, riga
from app.database import get_db
from app.js import adesso_iso
from app.models import Capability, Setting

router = APIRouter(prefix="/api", tags=["catalogo"])

DATI = Path(__file__).resolve().parent.parent / "seed" / "dati"
CAPABILITY = _json.loads((DATI / "capabilities.json").read_text(encoding="utf-8"))
DOMINI = _json.loads((DATI / "domini-logo.json").read_text(encoding="utf-8"))


def _c(colonna):
    """Ordinamento binario di SQLite sui testi."""
    return colonna.collate("C")


async def _capability(db: AsyncSession) -> list[dict]:
    q = select(Capability).order_by(_c(Capability.l0), _c(Capability.l1), _c(Capability.l2), _c(Capability.l3),
                                    Capability.id)
    return [riga(r) for r in (await db.execute(q)).scalars().all()]


async def _semina_capability(db: AsyncSession) -> None:
    ora = adesso_iso()
    await db.execute(insert(Capability), [c | {"createdAt": ora, "updatedAt": ora} for c in CAPABILITY])
    await db.commit()


@router.get("/capabilities")
async def capability(db: AsyncSession = Depends(get_db)):
    try:
        dati = await _capability(db)
        if not dati:
            await _semina_capability(db)
            dati = await _capability(db)
        return json(dati)
    except Exception:
        await db.rollback()
        return json({"error": "Failed to fetch capabilities"}, 500)


@router.post("/capabilities")
async def reimposta_capability(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        corpo = await request.json()
        if isinstance(corpo, dict) and corpo.get("reset") is True:
            await db.execute(delete(Capability))
            await db.commit()
            await _semina_capability(db)
            dati = await _capability(db)
            return json({"success": True, "count": len(dati), "data": dati})
        if corpo is None:
            raise TypeError("Cannot read properties of null (reading 'reset')")
        return json({"error": "Invalid request"}, 400)
    except Exception:
        await db.rollback()
        return json({"error": "Failed to process request"}, 500)


@router.get("/settings")
async def impostazioni(db: AsyncSession = Depends(get_db)):
    try:
        q = select(Setting).order_by(_c(Setting.category), _c(Setting.value), Setting.id)
        return json([riga(r) for r in (await db.execute(q)).scalars().all()])
    except Exception:
        return json({"error": "Failed to fetch settings"}, 500)


PARZIALI = (
    (("salesforce",), "salesforce.com"), (("mysql",), "mysql.com"), (("node",), "nodejs.org"),
    (("magento", "magneto"), "magento.com"), (("sap",), "sap.com"), (("oracle",), "oracle.com"),
    (("microsoft", "office"), "microsoft.com"), (("google",), "google.com"), (("aws", "amazon"), "aws.amazon.com"),
    (("azure",), "azure.microsoft.com"), (("postgresql", "postgres"), "postgresql.org"), (("redis",), "redis.io"),
    (("docker",), "docker.com"), (("kubernetes", "k8s"), "kubernetes.io"),
)


def _dominio_noto(id_: str) -> str | None:
    if id_ in DOMINI:
        return DOMINI[id_]
    for parole, dominio in PARZIALI:
        if any(p in id_ for p in parole):
            return dominio
    return None


@router.get("/logo/{identifier}")
async def logo(identifier: str):
    """URL del favicon (Google) del dominio della tecnologia. La risposta dipende solo dall'identificativo."""
    try:
        minuscolo = identifier.lower().strip()
        senza_spazi = re.sub(r"\s+", "", minuscolo)
        dominio = _dominio_noto(minuscolo) or _dominio_noto(senza_spazi)
        if not dominio:
            dominio = identifier if "." in identifier else f"{senza_spazi}.com"
        risultato = {
            "identifier": identifier,
            "logoUrl": f"https://www.google.com/s2/favicons?domain={dominio}&sz=256",
            "name": identifier,
            "domain": dominio,
            "source": "google-favicon",
        }
        return JSONResponse(risultato, headers={"Cache-Control": "public, max-age=604800, immutable"})
    except Exception:
        return json({"error": "Failed to fetch logo"}, 500)
