"""Registro di audit append-only (SEC-14).

Ogni richiesta che modifica dati (POST, PUT, PATCH, DELETE sulle API) lascia una riga in `audit_log` con
utente, metodo, percorso, esito e IP. Il database rifiuta UPDATE, DELETE e TRUNCATE sulla tabella
(trigger della migrazione 002), quindi il registro non si può riscrivere dall'applicazione.
Middleware ASGI puro: legge solo lo stato della risposta, non il corpo (gli stream restano intatti).
"""
from __future__ import annotations

import logging

from app.models.audit import VoceAudit

log = logging.getLogger(__name__)
METODI = {"POST", "PUT", "PATCH", "DELETE"}


async def registra(utente: str, metodo: str, percorso: str, stato: int, ip: str | None) -> None:
    try:
        from app.database import AsyncSessionLocal

        async with AsyncSessionLocal() as db:
            db.add(VoceAudit(utente=utente[:200], metodo=metodo, percorso=percorso[:500], stato=stato, ip=(ip or "")[:64]))
            await db.commit()
    except Exception as e:  # l'audit non deve mai rompere la risposta, ma l'errore resta nei log
        log.error("voce di audit non salvata: %s", e)


class RegistroAudit:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in METODI or not scope["path"].startswith("/api/"):
            return await self.app(scope, receive, send)
        stato = {"codice": 500}

        async def invia(messaggio):
            if messaggio["type"] == "http.response.start":
                stato["codice"] = messaggio["status"]
            await send(messaggio)

        try:
            await self.app(scope, receive, invia)
        finally:
            utente = getattr(scope.get("state", {}).get("utente"), "id", None) if isinstance(scope.get("state"), dict) else None
            intestazioni = dict(scope.get("headers") or [])
            ip = intestazioni.get(b"x-forwarded-for", b"").decode().split(",")[0].strip() or (scope.get("client") or ("",))[0]
            await registra(utente or "anonimo", scope["method"], scope["path"], stato["codice"], ip)
