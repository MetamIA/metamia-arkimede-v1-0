"""Inventario EA: applicazioni, tecnologie, farm e macchine (CRUD con filtri, ricerca e paginazione).

Porta fedele di src/app/api/{applications,technologies,farms,machines}/route.ts: stessi parametri, stessi
messaggi e codici d'errore, stesse normalizzazioni (trim, null). Le differenze fra le quattro entità
(per esempio le tecnologie non tolgono gli spazi ai campi facoltativi) sono quelle dell'originale.
"""
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import and_, delete, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.comune import corpo_json, errore, errore_interno, id_valido, json, pagina, riga
from app.database import get_db
from app.js import adesso_iso, o_null, parse_int, trim, trim_o_null, vero
from app.models import Application, Farm, Machine, Technology

router = APIRouter(prefix="/api", tags=["inventario"])


def _simile(colonna, testo: str):
    """`like(col, %testo%)` di SQLite: senza distinzione fra maiuscole e minuscole, nessun carattere di escape."""
    return colonna.ilike(f"%{testo}%", escape="")


async def _una(db: AsyncSession, modello, id_: int):
    return (await db.execute(select(modello).where(modello.id == id_).limit(1))).scalar_one_or_none()


async def _elenco(db: AsyncSession, modello, condizioni: list, request: Request):
    q = select(modello)
    if condizioni:
        q = q.where(and_(*condizioni))
    q = pagina(q.order_by(modello.id), request, 100, 500)
    return [riga(r) for r in (await db.execute(q)).scalars().all()]


async def _modifica(db: AsyncSession, modello, id_: int, valori: dict[str, Any]) -> dict:
    r = (await db.execute(update(modello).where(modello.id == id_).values(**valori).returning(modello))).scalar_one()
    await db.commit()
    return riga(r)


async def _cancella(db: AsyncSession, modello, id_: int) -> dict:
    r = (await db.execute(delete(modello).where(modello.id == id_).returning(modello))).scalar_one_or_none()
    await db.commit()
    return riga(r)


async def _crea(db: AsyncSession, modello, valori: dict[str, Any]) -> dict:
    obj = modello(**valori)
    db.add(obj)
    await db.commit()
    await db.refresh(obj)
    return riga(obj)


# ------------------------------------------------------------------ applicazioni

CAMPI_APP = ("description", "technologies", "primaryTechnologies", "applicationOwner", "area", "licensingModel",
             "cotsCustom", "status", "target", "cloud", "processL1", "processL2", "processL3", "notes",
             "mainApplication", "layerL0")


@router.get("/applications")
async def applicazioni(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = id_valido(p.get("id"))
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Application, id_)
            return json(riga(r)) if r else errore("Application not found", "NOT_FOUND", 404)
        c = []
        if p.get("search"):
            s = p["search"]
            c.append(or_(_simile(Application.name, s), _simile(Application.alias, s), _simile(Application.description, s),
                         _simile(Application.area, s)))
        for campo in ("status", "cloud", "area", "target"):
            if p.get(campo):
                c.append(getattr(Application, campo) == p[campo])
        return json(await _elenco(db, Application, c, request))
    except Exception as e:
        return errore_interno(e)


@router.post("/applications")
async def crea_applicazione(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        alias, name = b.get("alias"), b.get("name")
        if not vero(alias) or trim(alias) == "":
            return errore("Alias is required and cannot be empty", "MISSING_ALIAS")
        if not vero(name) or trim(name) == "":
            return errore("Name is required and cannot be empty", "MISSING_NAME")
        valori = {"alias": trim(alias), "name": trim(name)}
        valori |= {k: trim_o_null(b.get(k)) for k in CAMPI_APP}
        ora = adesso_iso()
        return json(await _crea(db, Application, valori | {"createdAt": ora, "updatedAt": ora}), 201)
    except Exception as e:
        return errore_interno(e)


@router.put("/applications")
async def modifica_applicazione(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Application, id_):
            return errore("Application not found", "NOT_FOUND", 404)
        b = await corpo_json(request)
        v: dict[str, Any] = {}
        for k in ("alias", "name"):
            if k in b:
                v[k] = trim(b[k])
        for k in CAMPI_APP:
            if k in b:
                v[k] = trim_o_null(b[k])
        if v.get("alias") == "":
            return errore("Alias cannot be empty", "INVALID_ALIAS")
        if v.get("name") == "":
            return errore("Name cannot be empty", "INVALID_NAME")
        v["updatedAt"] = adesso_iso()
        return json(await _modifica(db, Application, id_, v))
    except Exception as e:
        return errore_interno(e)


@router.delete("/applications")
async def cancella_applicazione(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Application, id_):
            return errore("Application not found", "NOT_FOUND", 404)
        return json({"message": "Application deleted successfully", "application": await _cancella(db, Application, id_)})
    except Exception as e:
        return errore_interno(e)


# ------------------------------------------------------------------ tecnologie

CAMPI_TECH = ("category", "vendor", "version", "iconName", "layerL0", "processL1", "processL2", "processL3")


@router.get("/technologies")
async def tecnologie(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = parse_int(p["id"])
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Technology, id_)
            return json(riga(r)) if r else errore("Technology not found", "NOT_FOUND", 404)
        c = []
        if p.get("search"):
            c.append(or_(_simile(Technology.name, p["search"]), _simile(Technology.vendor, p["search"])))
        for campo in ("category", "vendor", "processL1", "processL2"):
            if p.get(campo):
                c.append(getattr(Technology, campo) == p[campo])
        return json(await _elenco(db, Technology, c, request))
    except Exception as e:
        return errore_interno(e)


@router.post("/technologies")
async def crea_tecnologia(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        name = b.get("name")
        if not vero(name) or trim(name) == "":
            return errore("Name is required and cannot be empty", "MISSING_REQUIRED_FIELD")
        ora = adesso_iso()
        valori = {"name": trim(name)} | {k: o_null(b.get(k)) for k in CAMPI_TECH} | {"createdAt": ora, "updatedAt": ora}
        return json(await _crea(db, Technology, valori), 201)
    except Exception as e:
        return errore_interno(e)


@router.put("/technologies")
async def modifica_tecnologia(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Technology, id_):
            return errore("Technology not found", "NOT_FOUND", 404)
        b = await corpo_json(request)
        v: dict[str, Any] = {"updatedAt": adesso_iso()}
        if "name" in b:
            if trim(b["name"]) == "":
                return errore("Name cannot be empty", "INVALID_NAME")
            v["name"] = trim(b["name"])
        for k in CAMPI_TECH:
            if k in b:
                v[k] = b[k]
        return json(await _modifica(db, Technology, id_, v))
    except Exception as e:
        return errore_interno(e)


@router.delete("/technologies")
async def cancella_tecnologia(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Technology, id_):
            return errore("Technology not found", "NOT_FOUND", 404)
        return json({"message": "Technology deleted successfully", "technology": await _cancella(db, Technology, id_)})
    except Exception as e:
        return errore_interno(e)


# ------------------------------------------------------------------ farm

def _trim_alternativo(b: dict, principale: str, alternativo: str) -> str | None:
    """`principale?.trim() || body.alternativo?.trim() || null`."""
    return trim_o_null(b.get(principale)) or trim_o_null(b.get(alternativo))


@router.get("/farms")
async def farm(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = id_valido(p["id"])
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Farm, id_)
            return json(riga(r)) if r else errore("Farm not found", "FARM_NOT_FOUND", 404)
        c = []
        if p.get("search"):
            c.append(or_(_simile(Farm.name, p["search"]), _simile(Farm.description, p["search"])))
        tipo = p.get("Type") or p.get("type")
        hosting = p.get("Hosting") or p.get("cloudType")
        if tipo:
            c.append(Farm.Type == tipo)
        if hosting:
            c.append(Farm.Hosting == hosting)
        if p.get("location"):
            c.append(Farm.location == p["location"])
        return json(await _elenco(db, Farm, c, request))
    except Exception as e:
        return errore_interno(e)


@router.post("/farms")
async def crea_farm(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        name = b.get("name")
        if not vero(name) or not isinstance(name, str) or name.strip() == "":
            return errore("Name is required and cannot be empty", "MISSING_NAME")
        ora = adesso_iso()
        valori = {
            "name": name.strip(),
            "Type": _trim_alternativo(b, "Type", "type"),
            "location": trim_o_null(b.get("location")),
            "Hosting": _trim_alternativo(b, "Hosting", "cloudType"),
            "description": trim_o_null(b.get("description")),
            "technologies": trim_o_null(b.get("technologies")),
            "createdAt": ora,
            "updatedAt": ora,
        }
        return json(await _crea(db, Farm, valori), 201)
    except Exception as e:
        return errore_interno(e)


@router.put("/farms")
async def modifica_farm(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        b = await corpo_json(request)
        if not await _una(db, Farm, id_):
            return errore("Farm not found", "FARM_NOT_FOUND", 404)
        if "name" in b and (not isinstance(b["name"], str) or b["name"].strip() == ""):
            return errore("Name cannot be empty", "INVALID_NAME")
        v: dict[str, Any] = {"updatedAt": adesso_iso()}
        if "name" in b:
            v["name"] = b["name"].strip()
        if "Type" in b:
            v["Type"] = trim_o_null(b["Type"])
        elif "type" in b:
            v["Type"] = trim_o_null(b["type"])
        if "location" in b:
            v["location"] = trim_o_null(b["location"])
        if "Hosting" in b:
            v["Hosting"] = trim_o_null(b["Hosting"])
        elif "cloudType" in b:
            v["Hosting"] = trim_o_null(b["cloudType"])
        for k in ("description", "technologies"):
            if k in b:
                v[k] = trim_o_null(b[k])
        return json(await _modifica(db, Farm, id_, v))
    except Exception as e:
        return errore_interno(e)


@router.delete("/farms")
async def cancella_farm(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Farm, id_):
            return errore("Farm not found", "FARM_NOT_FOUND", 404)
        return json({"message": "Farm deleted successfully", "farm": await _cancella(db, Farm, id_)})
    except Exception as e:
        return errore_interno(e)


# ------------------------------------------------------------------ macchine

CAMPI_MACCHINA = ("hostname", "os", "cpu", "ramGb", "storageGb", "ipAddress", "provider")


def _trim_se_vero(v: Any) -> str | None:
    """`v ? v.trim() : null`."""
    return trim(v) if vero(v) else None


@router.get("/machines")
async def macchine(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = id_valido(p["id"])
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Machine, id_)
            return json(riga(r)) if r else errore("Machine not found", "MACHINE_NOT_FOUND", 404)
        c = []
        if p.get("search"):
            s = p["search"]
            c.append(or_(_simile(Machine.name, s), _simile(Machine.hostname, s), _simile(Machine.ipAddress, s)))
        if p.get("farmId"):
            farm_id = parse_int(p["farmId"])
            if farm_id is not None:
                c.append(Machine.farmId == farm_id)
        tipo = p.get("Type") or p.get("type")
        if tipo:
            c.append(Machine.Type == tipo)
        for campo in ("os", "status", "provider"):
            if p.get(campo):
                c.append(getattr(Machine, campo) == p[campo])
        return json(await _elenco(db, Machine, c, request))
    except Exception as e:
        return errore_interno(e)


@router.post("/machines")
async def crea_macchina(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        name = b.get("name")
        if not vero(name) or not isinstance(name, str) or name.strip() == "":
            return errore("Name is required and cannot be empty", "MISSING_NAME")
        if not vero(b.get("farmId")):
            return errore("Farm ID is required", "MISSING_FARM_ID")
        farm_id = parse_int(b["farmId"])
        if farm_id is None:
            return errore("Farm ID must be a valid integer", "INVALID_FARM_ID")
        ora = adesso_iso()
        valori = {"farmId": farm_id, "name": name.strip()}
        valori["Type"] = _trim_se_vero(b.get("Type")) if vero(b.get("Type")) else _trim_se_vero(b.get("type"))
        valori |= {k: _trim_se_vero(b.get(k)) for k in CAMPI_MACCHINA}
        valori["status"] = trim(b["status"]) if vero(b.get("status")) else "active"
        return json(await _crea(db, Machine, valori | {"createdAt": ora, "updatedAt": ora}), 201)
    except Exception as e:
        return errore_interno(e)


@router.put("/machines")
async def modifica_macchina(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Machine, id_):
            return errore("Machine not found", "MACHINE_NOT_FOUND", 404)
        b = await corpo_json(request)
        if "name" in b and (not isinstance(b["name"], str) or b["name"].strip() == ""):
            return errore("Name cannot be empty", "INVALID_NAME")
        if "farmId" in b and parse_int(b["farmId"]) is None:
            return errore("Farm ID must be a valid integer", "INVALID_FARM_ID")
        v: dict[str, Any] = {"updatedAt": adesso_iso()}
        if "name" in b:
            v["name"] = b["name"].strip()
        if "farmId" in b:
            v["farmId"] = parse_int(b["farmId"])
        # «type» nell'originale finisce in una chiave che non è una colonna e Drizzle la ignora: il tipo non si modifica
        if "type" in b:
            _trim_se_vero(b["type"])
        for k in (*CAMPI_MACCHINA, "status"):
            if k in b:
                v[k] = _trim_se_vero(b[k])
        return json(await _modifica(db, Machine, id_, v))
    except Exception as e:
        return errore_interno(e)


@router.delete("/machines")
async def cancella_macchina(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Machine, id_):
            return errore("Machine not found", "MACHINE_NOT_FOUND", 404)
        return json({"message": "Machine deleted successfully", "machine": await _cancella(db, Machine, id_)})
    except Exception as e:
        return errore_interno(e)
