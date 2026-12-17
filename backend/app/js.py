"""Semantica JavaScript usata dalle API originali in Next.js, riprodotta in Python per la parità delle risposte.

Le API di ARKimede sono state portate da route handler TypeScript a FastAPI: le stesse richieste devono dare
le stesse risposte (tests/parita). Qui stanno le poche regole di JavaScript da cui dipendono: `parseInt`,
`parseFloat`, la «verità» dei valori, `x?.trim() || null`, `JSON.stringify` e i numeri di `Math.round`.
"""
import json
import math
import re
from datetime import datetime, timezone
from typing import Any

_INT = re.compile(r"^[\s\uFEFF\xA0]*([+-]?)(0[xX][0-9a-fA-F]+|\d+)")
_FLOAT = re.compile(r"^[\s\uFEFF\xA0]*([+-]?(?:Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?))")


def stringa(v: Any) -> str:
    """String(v) di JavaScript per i tipi che arrivano da JSON."""
    if v is None:
        return "null"
    if v is True:
        return "true"
    if v is False:
        return "false"
    if isinstance(v, float):
        if math.isnan(v):
            return "NaN"
        if v.is_integer() and abs(v) < 1e21:
            return str(int(v))
        return repr(v)
    if isinstance(v, list):
        return ",".join("" if x is None else stringa(x) for x in v)
    if isinstance(v, dict):
        return "[object Object]"
    return str(v)


def parse_int(v: Any) -> int | None:
    """parseInt(v) di JavaScript; None al posto di NaN."""
    m = _INT.match(stringa(v))
    if not m:
        return None
    segno, cifre = m.groups()
    n = int(cifre, 16) if cifre[:2].lower() == "0x" else int(cifre)
    return -n if segno == "-" else n


def parse_float(v: Any) -> float | None:
    """parseFloat(v) di JavaScript; None al posto di NaN."""
    m = _FLOAT.match(stringa(v))
    if not m:
        return None
    t = m.group(1)
    return float(t.replace("Infinity", "inf"))


def vero(v: Any) -> bool:
    """Verità di JavaScript: falsi sono undefined/null, false, 0, NaN e la stringa vuota."""
    if v is None or v is False:
        return False
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return not (v == 0 or (isinstance(v, float) and math.isnan(v)))
    if isinstance(v, str):
        return v != ""
    return True


def trim(v: Any) -> str:
    """v.trim(): su un valore che non è una stringa JavaScript lancia TypeError (e la route risponde 500)."""
    if not isinstance(v, str):
        raise TypeError(f"{stringa(v)}.trim is not a function")
    return v.strip()


def trim_o_null(v: Any) -> str | None:
    """`v?.trim() || null`."""
    if v is None:
        return None
    t = trim(v)
    return t or None


def o_null(v: Any) -> Any:
    """`v || null`."""
    return v if vero(v) else None


def numeri_js(x: Any) -> Any:
    """Numeri come li scrive JSON.stringify: 2.0 → 2, NaN e infinito → null."""
    if isinstance(x, float):
        if math.isnan(x) or math.isinf(x):
            return None
        if x.is_integer() and abs(x) < 1e21:
            return int(x)
        return x
    if isinstance(x, list):
        return [numeri_js(v) for v in x]
    if isinstance(x, dict):
        return {k: numeri_js(v) for k, v in x.items()}
    return x


def stringify(obj: Any, rientro: int | None = None) -> str:
    """JSON.stringify(obj) (o JSON.stringify(obj, null, rientro)): compatto, chiavi nell'ordine dato, Unicode in chiaro."""
    if rientro:
        return json.dumps(numeri_js(obj), ensure_ascii=False, indent=rientro)
    return json.dumps(numeri_js(obj), ensure_ascii=False, separators=(",", ":"))


def arrotonda(x: float) -> float:
    """Math.round(x): metà sempre verso +∞ (round() di Python arrotonda al pari)."""
    return float(math.floor(x + 0.5))


def adesso_iso() -> str:
    """new Date().toISOString(): UTC, millisecondi, suffisso Z."""
    t = datetime.now(timezone.utc)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + f"{t.microsecond // 1000:03d}Z"


def data_js(testo: str | None) -> datetime | None:
    """new Date(testo) per le stringhe ISO 8601 salvate dall'app."""
    if not testo:
        return None
    try:
        d = datetime.fromisoformat(testo.replace("Z", "+00:00"))
    except ValueError:
        return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
