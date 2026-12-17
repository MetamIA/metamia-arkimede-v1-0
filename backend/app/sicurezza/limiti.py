"""Limiti di richieste (SEC-11) con SlowAPI.

- LIMITE_API (predefinito 50 richieste in 10 secondi, finestra mobile) vale per endpoint e per client: frena le
  raffiche senza toccare l'uso normale (una pagina chiama endpoint diversi, ciascuno poche volte);
- LIMITE_AGENTI (predefinito 10/minute) vale sugli endpoint che chiamano il modello (decoratore
  `@limiter.limit`): protegge costi e quota.

Il limite predefinito è una dipendenza FastAPI e non il middleware di SlowAPI: con FastAPI 0.168 i router inclusi
sono incapsulati (`_IncludedRouter`) e il middleware 0.1.10 non trova più la route, quindi non applicherebbe nulla.
La dipendenza usa lo stesso motore e la stessa memoria del limiter.

Il client è l'IP del primo X-Forwarded-For (impostato dal BFF di Next.js, unico a raggiungere il backend
nel compose: la porta 8000 non è pubblicata) o, in mancanza, l'IP della connessione.
"""
from __future__ import annotations

from fastapi import HTTPException, Request
from limits import parse
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import get_settings


def chiave_client(request: Request) -> str:
    inoltro = request.headers.get("x-forwarded-for", "")
    return inoltro.split(",")[0].strip() or get_remote_address(request)


limiter = Limiter(key_func=chiave_client, strategy="moving-window", headers_enabled=False)
LIMITE_AGENTI = get_settings().limite_agenti
LIMITE_API = parse(get_settings().limite_api)


async def limite_predefinito(request: Request) -> None:
    """Dipendenza registrata su tutta l'app: un contatore per endpoint (modello di percorso) e per client."""
    endpoint = request.scope.get("endpoint")
    nome = f"{endpoint.__module__}.{endpoint.__name__}" if endpoint else request.url.path
    if nome in limiter._exempt_routes or nome in limiter._route_limits:  # esenti o con un limite proprio
        return
    if not limiter.limiter.hit(LIMITE_API, "predefinito", nome, chiave_client(request)):
        raise HTTPException(status_code=429, detail=f"Troppe richieste: limite {get_settings().limite_api}")
