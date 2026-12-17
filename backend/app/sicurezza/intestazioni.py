"""Intestazioni di sicurezza su ogni risposta del backend (SEC-10).

Middleware ASGI puro (non BaseHTTPMiddleware): aggiunge le intestazioni all'avvio della risposta senza
toccare il corpo, quindi gli stream SSE degli agenti restano senza buffering.
"""
from __future__ import annotations

INTESTAZIONI = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
    (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
    # le API restituiscono dati, mai pagine: nessuna risorsa attiva ammessa
    (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'"),
    (b"cross-origin-resource-policy", b"same-origin"),
]


class IntestazioniSicurezza:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        async def invia(messaggio):
            if messaggio["type"] == "http.response.start":
                presenti = {k.lower() for k, _ in messaggio.get("headers", [])}
                messaggio["headers"] = [(k, v) for k, v in messaggio.get("headers", []) if k.lower() != b"server"] + [
                    (k, v) for k, v in INTESTAZIONI if k not in presenti]
            await send(messaggio)

        await self.app(scope, receive, invia)
