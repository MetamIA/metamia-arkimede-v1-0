"""Strumenti comuni ai router: righe come dizionari con le chiavi delle API originali, risposte d'errore,
limiti di paginazione con la semantica di SQLite."""
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse
from sqlalchemy import Float, Integer, Select, inspect

from app.js import numeri_js, parse_float, parse_int, stringa


def riga(obj) -> dict[str, Any] | None:
    """Riga ORM → dizionario con le chiavi Drizzle, nell'ordine dello schema (come le restituiva l'app originale)."""
    if obj is None:
        return None
    return {a.key: getattr(obj, a.key) for a in inspect(type(obj)).column_attrs}


def colonne(modello) -> dict[str, Any]:
    """Chiave JSON → attributo del modello, per i campi che le API accettano «a spread» (`...change.data`)."""
    return {a.key: a for a in inspect(modello).column_attrs}


def json(corpo: Any, stato: int = 200, intestazioni: dict | None = None) -> JSONResponse:
    return JSONResponse(numeri_js(corpo), status_code=stato, headers=intestazioni)


def errore(messaggio: str, codice: str | None = None, stato: int = 400) -> JSONResponse:
    corpo: dict[str, Any] = {"error": messaggio}
    if codice:
        corpo["code"] = codice
    return JSONResponse(corpo, status_code=stato)


def errore_interno(e: Exception, codice: str | None = None) -> JSONResponse:
    return errore("Internal server error: " + str(e), codice, 500)


async def corpo_json(request: Request) -> Any:
    """`await request.json()` seguito da `const {...} = body`: un corpo non valido o `null` solleva un'eccezione
    (la route risponde 500); un array o un valore semplice non ha i campi cercati, quindi vale come oggetto vuoto."""
    corpo = await request.json()
    if corpo is None:
        raise TypeError("Cannot destructure 'body' as it is null.")
    return corpo if isinstance(corpo, dict) else {}


def pagina(q: Select, request: Request, predefinito: int, massimo: int) -> Select:
    """`Math.min(parseInt(limit ?? predefinito), massimo)` e `parseInt(offset ?? '0')`, con SQLite:
    un limite negativo vuol dire nessun limite, un offset negativo vale zero."""
    p = request.query_params
    limite = parse_int(p.get("limit", str(predefinito)))
    limite = None if limite is None else min(limite, massimo)
    scarto = parse_int(p.get("offset", "0")) or 0
    if limite is not None and limite >= 0:
        q = q.limit(limite)
    if scarto > 0:
        q = q.offset(scarto)
    return q


def id_valido(valore: str | None) -> int | None:
    """`!id || isNaN(parseInt(id))` → None; altrimenti parseInt(id)."""
    if not valore:
        return None
    return parse_int(valore)


def per_colonne(modello, dati: dict[str, Any]) -> dict[str, Any]:
    """`db.insert(t).values({...dati})` di Drizzle su libSQL: le chiavi che non sono colonne si ignorano e i
    valori prendono l'affinità della colonna (testo → stringa, numeri da stringa → numero), come in SQLite."""
    cols = colonne(modello)
    out: dict[str, Any] = {}
    for k, v in dati.items():
        if k not in cols:
            continue
        tipo = cols[k].columns[0].type
        if v is None:
            out[k] = None
        elif isinstance(tipo, Integer):
            n = parse_int(v) if isinstance(v, str) else v
            out[k] = int(n) if isinstance(n, float) and n.is_integer() else (int(v) if isinstance(v, bool) else n)
        elif isinstance(tipo, Float):
            out[k] = (parse_float(v) if isinstance(v, str) else float(v)) if not isinstance(v, (dict, list)) else v
        elif isinstance(v, bool):
            out[k] = "1" if v else "0"
        elif isinstance(v, (int, float)):
            out[k] = stringa(v)
        else:
            out[k] = v
    return out
