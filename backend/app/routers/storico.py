"""Storico delle modifiche: changelog, statistiche, snapshot, ripristino e applicazione delle modifiche proposte.

Porta di src/app/api/{changelogs,changelogs/stats,snapshots,snapshots/[id]/restore,commit-changes}. Come
nell'originale ogni istruzione è confermata subito (libSQL non apriva transazioni): se una modifica fallisce,
lo snapshot e le modifiche precedenti restano, e l'errore finisce nell'elenco `errors` della risposta.
"""
import json as _json
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import and_, delete, insert, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.comune import corpo_json, errore, errore_interno, id_valido, json, pagina, per_colonne, riga
from app.database import get_db
from app.js import adesso_iso, arrotonda, data_js, o_null, parse_float, parse_int, stringify, trim, vero
from app.models import Application, Changelog, Infrastructure, Snapshot, Technology

router = APIRouter(prefix="/api", tags=["storico"])

AZIONI = ["document_parse", "manual_edit", "rollback"]
ENTITA = ["application", "technology", "infrastructure"]
STATI = ["pending", "approved", "rejected", "applied"]


def _in(valore: Any, ammessi: list[str]) -> bool:
    """`ammessi.includes(valore)`: uguaglianza stretta, quindi solo stringhe."""
    return isinstance(valore, str) and valore in ammessi


def _confidenza_non_valida(v: Any) -> bool:
    n = parse_float(v)
    return n is None or n < 0 or n > 1


async def _una(db: AsyncSession, modello, id_: int):
    return (await db.execute(select(modello).where(modello.id == id_).limit(1))).scalar_one_or_none()


# ------------------------------------------------------------------ changelog

@router.get("/changelogs")
async def changelog(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = parse_int(p["id"])
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Changelog, id_)
            return json(riga(r)) if r else errore("Changelog not found", "NOT_FOUND", 404)
        c = []
        if p.get("entity_type"):
            if not _in(p["entity_type"], ENTITA):
                return errore(f"Invalid entity_type. Must be one of: {', '.join(ENTITA)}", "INVALID_ENTITY_TYPE")
            c.append(Changelog.entityType == p["entity_type"])
        if p.get("status"):
            if not _in(p["status"], STATI):
                return errore(f"Invalid status. Must be one of: {', '.join(STATI)}", "INVALID_STATUS")
            c.append(Changelog.status == p["status"])
        if p.get("action_type"):
            if not _in(p["action_type"], AZIONI):
                return errore(f"Invalid action_type. Must be one of: {', '.join(AZIONI)}", "INVALID_ACTION_TYPE")
            c.append(Changelog.actionType == p["action_type"])
        if p.get("snapshot_id"):
            sid = parse_int(p["snapshot_id"])
            if sid is None:
                return errore("Valid snapshot_id is required", "INVALID_SNAPSHOT_ID")
            c.append(Changelog.snapshotId == sid)
        q = select(Changelog)
        if c:
            q = q.where(and_(*c))
        q = pagina(q.order_by(Changelog.createdAt.desc(), Changelog.id.desc()), request, 20, 100)
        return json([riga(r) for r in (await db.execute(q)).scalars().all()])
    except Exception as e:
        return errore_interno(e)


@router.post("/changelogs")
async def crea_changelog(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        azione, entita, modifiche, stato = b.get("actionType"), b.get("entityType"), b.get("changes"), b.get("status")
        entity_id, alias, confidenza, snapshot_id = b.get("entityId"), b.get("entityAlias"), b.get("confidence"), b.get("snapshotId")
        if not vero(azione):
            return errore("actionType is required", "MISSING_ACTION_TYPE")
        if not vero(entita):
            return errore("entityType is required", "MISSING_ENTITY_TYPE")
        if not vero(modifiche):
            return errore("changes is required", "MISSING_CHANGES")
        if not _in(azione, AZIONI):
            return errore(f"Invalid actionType. Must be one of: {', '.join(AZIONI)}", "INVALID_ACTION_TYPE")
        if not _in(entita, ENTITA):
            return errore(f"Invalid entityType. Must be one of: {', '.join(ENTITA)}", "INVALID_ENTITY_TYPE")
        if vero(stato) and not _in(stato, STATI):
            return errore(f"Invalid status. Must be one of: {', '.join(STATI)}", "INVALID_STATUS")
        if not isinstance(modifiche, dict):
            return errore("changes must be a valid object", "INVALID_CHANGES")
        if confidenza is not None and _confidenza_non_valida(confidenza):
            return errore("confidence must be between 0 and 1", "INVALID_CONFIDENCE")
        if entity_id is not None and parse_int(entity_id) is None:
            return errore("entityId must be a valid integer", "INVALID_ENTITY_ID")
        if snapshot_id is not None and parse_int(snapshot_id) is None:
            return errore("snapshotId must be a valid integer", "INVALID_SNAPSHOT_ID")
        valori: dict[str, Any] = {
            "actionType": azione,
            "entityType": entita,
            "changes": stringify(modifiche),
            "createdAt": adesso_iso(),
            "status": stato if vero(stato) else "pending",
        }
        if entity_id is not None:
            valori["entityId"] = parse_int(entity_id)
        if vero(alias):
            valori["entityAlias"] = trim(alias)
        if confidenza is not None:
            valori["confidence"] = parse_float(confidenza)
        if snapshot_id is not None:
            valori["snapshotId"] = parse_int(snapshot_id)
        r = (await db.execute(insert(Changelog).values(**valori).returning(Changelog))).scalar_one()
        await db.commit()
        return json(riga(r), 201)
    except Exception as e:
        return errore_interno(e)


@router.put("/changelogs")
async def modifica_changelog(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Changelog, id_):
            return errore("Changelog not found", "NOT_FOUND", 404)
        b = await corpo_json(request)
        stato, confidenza = b.get("status"), b.get("confidence")
        if vero(stato) and not _in(stato, STATI):
            return errore(f"Invalid status. Must be one of: {', '.join(STATI)}", "INVALID_STATUS")
        if confidenza is not None and _confidenza_non_valida(confidenza):
            return errore("confidence must be between 0 and 1", "INVALID_CONFIDENCE")
        v: dict[str, Any] = {}
        if vero(stato):
            v["status"] = stato
        if confidenza is not None:
            v["confidence"] = parse_float(confidenza)
        if "entityAlias" in b:
            v["entityAlias"] = trim(b["entityAlias"]) if vero(b["entityAlias"]) else None
        if not v:
            return errore("No valid fields to update", "NO_UPDATE_FIELDS")
        r = (await db.execute(update(Changelog).where(Changelog.id == id_).values(**v).returning(Changelog))).scalar_one()
        await db.commit()
        return json(riga(r))
    except Exception as e:
        return errore_interno(e)


@router.delete("/changelogs")
async def cancella_changelog(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Changelog, id_):
            return errore("Changelog not found", "NOT_FOUND", 404)
        r = (await db.execute(delete(Changelog).where(Changelog.id == id_).returning(Changelog))).scalar_one()
        await db.commit()
        return json({"message": "Changelog deleted successfully", "changelog": riga(r)})
    except Exception as e:
        return errore_interno(e)


@router.get("/changelogs/stats")
async def statistiche(db: AsyncSession = Depends(get_db)):
    try:
        tutti = (await db.execute(select(Changelog).order_by(Changelog.id))).scalars().all()
        per_stato = dict.fromkeys(STATI, 0)
        per_entita = dict.fromkeys(ENTITA, 0)
        per_azione = dict.fromkeys(AZIONI, 0)
        fiducia = {"average": 0, "highConfidence": 0, "mediumConfidence": 0, "lowConfidence": 0}
        recenti = {"last24Hours": 0, "last7Days": 0, "last30Days": 0}
        ora = datetime.now(timezone.utc)
        soglie = {"last24Hours": ora - timedelta(days=1), "last7Days": ora - timedelta(days=7),
                  "last30Days": ora - timedelta(days=30)}
        somma, conteggio = 0.0, 0
        for c in tutti:
            if c.status in per_stato:
                per_stato[c.status] += 1
            if c.entityType in per_entita:
                per_entita[c.entityType] += 1
            if c.actionType in per_azione:
                per_azione[c.actionType] += 1
            if c.confidence is not None:
                somma += c.confidence
                conteggio += 1
                livello = "highConfidence" if c.confidence >= 0.8 else "mediumConfidence" if c.confidence >= 0.5 else "lowConfidence"
                fiducia[livello] += 1
            creato = data_js(c.createdAt)
            if creato:
                for k, soglia in soglie.items():
                    if creato >= soglia:
                        recenti[k] += 1
        fiducia["average"] = arrotonda(somma / conteggio * 100) / 100 if conteggio else 0
        return json({
            "total": len(tutti),
            "byStatus": per_stato,
            "byEntityType": per_entita,
            "byActionType": per_azione,
            "confidence": fiducia,
            "recentActivity": recenti,
        })
    except Exception as e:
        return errore_interno(e)


# ------------------------------------------------------------------ snapshot

@router.get("/snapshots")
async def snapshot(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        p = request.query_params
        if p.get("id"):
            id_ = id_valido(p["id"])
            if id_ is None:
                return errore("Valid ID is required", "INVALID_ID")
            r = await _una(db, Snapshot, id_)
            return json(riga(r)) if r else errore("Snapshot not found", "SNAPSHOT_NOT_FOUND", 404)
        q = pagina(select(Snapshot).order_by(Snapshot.createdAt.desc(), Snapshot.id.desc()), request, 10, 100)
        return json([riga(r) for r in (await db.execute(q)).scalars().all()])
    except Exception as e:
        return errore_interno(e)


@router.post("/snapshots")
async def crea_snapshot(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        dati, conteggio = b.get("data"), b.get("changesCount")
        if dati is None:
            return errore("data field is required", "MISSING_DATA")
        if not isinstance(dati, (dict, list)):
            return errore("data must be a valid object", "INVALID_DATA_TYPE")
        if conteggio is None:
            return errore("changesCount field is required", "MISSING_CHANGES_COUNT")
        if isinstance(conteggio, bool) or not isinstance(conteggio, (int, float)) or conteggio < 0:
            return errore("changesCount must be a number >= 0", "INVALID_CHANGES_COUNT")
        valori = {"description": b.get("description"), "data": stringify(dati), "changesCount": conteggio,
                  "createdAt": adesso_iso()}
        r = (await db.execute(insert(Snapshot).values(**per_colonne(Snapshot, valori)).returning(Snapshot))).scalar_one()
        await db.commit()
        return json(riga(r), 201)
    except Exception as e:
        return errore_interno(e)


@router.delete("/snapshots")
async def cancella_snapshot(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        id_ = id_valido(request.query_params.get("id"))
        if id_ is None:
            return errore("Valid ID is required", "INVALID_ID")
        if not await _una(db, Snapshot, id_):
            return errore("Snapshot not found", "SNAPSHOT_NOT_FOUND", 404)
        r = (await db.execute(delete(Snapshot).where(Snapshot.id == id_).returning(Snapshot))).scalar_one()
        await db.commit()
        return json({"message": "Snapshot deleted successfully", "snapshot": riga(r)})
    except Exception as e:
        return errore_interno(e)


async def _fotografia(db: AsyncSession) -> tuple[dict[str, list[dict]], int]:
    """Applicazioni, tecnologie e infrastruttura correnti, senza `id`, come le salvava l'originale."""
    dati: dict[str, list[dict]] = {}
    for chiave, modello in (("applications", Application), ("technologies", Technology),
                            ("infrastructure", Infrastructure)):
        righe = (await db.execute(select(modello).order_by(modello.id))).scalars().all()
        dati[chiave] = [{k: v for k, v in riga(r).items() if k != "id"} for r in righe]
    return dati, sum(len(v) for v in dati.values())


async def _nuovo_snapshot(db: AsyncSession, descrizione: str, dati: dict, conteggio: int) -> int:
    r = (await db.execute(insert(Snapshot).values(createdAt=adesso_iso(), description=descrizione,
                                                  data=stringify(dati), changesCount=conteggio)
                          .returning(Snapshot.id))).scalar_one()
    await db.commit()
    return r


def _campo(record: Any, chiave: str) -> Any:
    """`record.chiave` di JavaScript: undefined sui valori che non sono oggetti, TypeError su null."""
    if record is None:
        raise TypeError(f"Cannot read properties of null (reading '{chiave}')")
    return record.get(chiave) if isinstance(record, dict) else None


# Campi ripristinati per tabella: chiave nel JSON dello snapshot → colonna. Il ripristino originale scriveva il
# tipo dell'infrastruttura nella chiave `type`, che non è una colonna, e lo perdeva: qui si legge `Type` (la
# chiave che lo snapshot contiene davvero) e, per gli snapshot scritti a mano, anche `type`.
RIPRISTINO = {
    "applications": (Application, ("alias", "name"), (
        "description", "technologies", "applicationOwner", "area", "licensingModel", "cotsCustom", "status",
        "target", "cloud", "processL1", "processL2", "processL3", "notes", "mainApplication", "layerL0",
        "primaryTechnologies")),
    "technologies": (Technology, ("name",), (
        "category", "vendor", "version", "iconName", "layerL0", "processL1", "processL2", "processL3")),
    "infrastructure": (Infrastructure, ("name",), (
        "Type", "location", "specifications", "applications", "status", "notes")),
}


@router.post("/snapshots/{id}/restore")
async def ripristina(id: str, db: AsyncSession = Depends(get_db)):
    try:
        sid = id_valido(id)
        if sid is None:
            return errore("Valid ID is required", "INVALID_ID")
        s = await _una(db, Snapshot, sid)
        if not s:
            return errore("Snapshot not found", "SNAPSHOT_NOT_FOUND", 404)
        try:
            dati = _json.loads(s.data)
        except ValueError:
            return errore("Invalid snapshot data format", "INVALID_SNAPSHOT_DATA")
        if not all(vero(_campo(dati, k)) for k in RIPRISTINO):
            return errore("Snapshot data missing required tables", "INCOMPLETE_SNAPSHOT_DATA")
        attuali, totale = await _fotografia(db)
        pre = await _nuovo_snapshot(db, f"Pre-restore snapshot (before restoring snapshot #{sid})", attuali, totale)
        for modello, _, _ in RIPRISTINO.values():
            await db.execute(delete(modello))
            await db.commit()
        conteggi = {}
        for chiave, (modello, obbligatori, facoltativi) in RIPRISTINO.items():
            conteggi[chiave] = 0
            elenco = dati[chiave]
            for rec in elenco if isinstance(elenco, list) else []:
                if not all(vero(_campo(rec, k)) for k in (*obbligatori, "createdAt", "updatedAt")):
                    continue
                valori = {k: rec[k] for k in obbligatori}
                for k in facoltativi:
                    v = o_null(rec.get(k))
                    if k == "Type" and v is None:
                        v = o_null(rec.get("type"))
                    valori[k] = v
                valori |= {"createdAt": rec["createdAt"], "updatedAt": rec["updatedAt"]}
                await db.execute(insert(modello).values(**per_colonne(modello, valori)))
                await db.commit()
                conteggi[chiave] += 1
        return json({"message": "Snapshot restored successfully", "snapshotId": sid, "preRestoreSnapshotId": pre,
                     "restoredCounts": conteggi})
    except Exception as e:
        await db.rollback()
        return errore_interno(e, "INTERNAL_ERROR")


# ------------------------------------------------------------------ applicazione delle modifiche

APPLICABILI = {
    "application": (Application, "alias"),
    "technology": (Technology, "name"),
    "infrastructure": (Infrastructure, "name"),
}


async def _applica(db: AsyncSession, change: Any, snapshot_id: int) -> bool:
    """Una modifica proposta: crea o aggiorna la riga e scrive il changelog. False se non riconosciuta."""
    tipo, azione = _campo(change, "type"), _campo(change, "action")
    if not isinstance(tipo, str) or tipo not in APPLICABILI:
        return False
    modello, etichetta = APPLICABILI[tipo]
    dati = _campo(change, "data")
    ha_dati = isinstance(change, dict) and "data" in change  # undefined sparisce da JSON.stringify, null resta
    dati_dict = dati if isinstance(dati, dict) else {}
    ora = adesso_iso()
    if azione == "create":
        nuova = (await db.execute(insert(modello).values(**per_colonne(modello, dati_dict | {"createdAt": ora, "updatedAt": ora}))
                                  .returning(modello))).scalar_one()
        await db.commit()
        entity_id, alias = nuova.id, getattr(nuova, etichetta)
        modifiche = {"action": "create"} | ({"data": dati} if ha_dati else {})
    elif azione == "update" and vero(_campo(change, "id")):
        id_ = per_colonne(modello, {"id": change["id"]})["id"]
        prima = riga(await _una(db, modello, id_))  # copia ora: l'UPDATE … RETURNING aggiorna l'oggetto in sessione
        dopo = (await db.execute(update(modello).where(modello.id == id_)
                                 .values(**per_colonne(modello, {k: v for k, v in dati_dict.items()} | {"updatedAt": ora}))
                                 .returning(modello))).scalar_one_or_none()
        await db.commit()
        if dopo is None:
            raise TypeError(f"Cannot read properties of undefined (reading '{etichetta}')")
        entity_id, alias = change["id"], getattr(dopo, etichetta)
        modifiche = {"action": "update", "before": prima} | ({"after": dati} if ha_dati else {})
    else:
        return False
    await db.execute(insert(Changelog).values(**per_colonne(Changelog, {
        "createdAt": ora, "actionType": "document_parse", "entityType": tipo, "entityId": entity_id,
        "entityAlias": alias, "changes": stringify(modifiche), "confidence": _campo(change, "confidence"),
        "snapshotId": snapshot_id, "status": "applied"})))
    await db.commit()
    return True


def _messaggio(e: Exception) -> str:
    """`error.message`: per gli errori del database solo la riga principale, senza SQL e parametri."""
    testo = str(getattr(e, "orig", None) or e)
    return testo.splitlines()[0] if testo else "Unknown error"


@router.post("/commit-changes")
async def applica_modifiche(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        b = await corpo_json(request)
        modifiche = b.get("changes") if isinstance(b, dict) else None
        if not isinstance(modifiche, list):
            return errore("Invalid changes array")
        attuali, _ = await _fotografia(db)
        sid = await _nuovo_snapshot(db, f"Pre-commit snapshot ({len(modifiche)} changes)", attuali, len(modifiche))
        applicate, errori = [], []
        for change in modifiche:
            try:
                if await _applica(db, change, sid):
                    applicate.append(change)
            except Exception as e:
                await db.rollback()
                errori.append({"change": change, "error": _messaggio(e)})
        return json({
            "success": True,
            "applied": applicate,
            "errors": errori,
            "snapshotId": sid,
            "message": f"{len(applicate)} modifiche applicate. Snapshot #{sid} creato per rollback.",
        })
    except Exception as e:
        await db.rollback()
        return json({"error": str(e) or "Failed to commit changes"}, 500)
