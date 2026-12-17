"""Identità della richiesta dentro PostgreSQL, per la Row Level Security (DB-04).

All'inizio di ogni transazione delle sessioni dell'app imposta, solo per quella transazione (set_config(..., true)):
  app.utente          id dell'utente (sub del token, «locale» in modalità locale)
  app.organizzazione  organizzazione dell'utente
Le policy delle migrazioni leggono questi valori con current_setting(..., true). Senza utente (script, seed, test
che non passano dalle API) i valori restano vuoti e le policy non mostrano nulla: il ruolo applicativo non vede dati
che non gli spettano. Il ruolo proprietario delle tabelle (migrazioni, seed) non è soggetto alla RLS.
"""
from __future__ import annotations

from sqlalchemy import event, text
from sqlalchemy.orm import Session

from app.sicurezza.auth import UTENTE

_IMPOSTA = text("select set_config('app.utente', :u, true), set_config('app.organizzazione', :o, true)")


def _identita(session: Session, transaction, connection) -> None:  # noqa: ARG001 - firma dell'evento
    u = UTENTE.get()
    connection.execute(_IMPOSTA, {"u": u.id if u else "", "o": (u.organizzazione or "") if u else ""})


def registra(session_class: type[Session]) -> None:
    """Collega l'evento alla classe di sessione sincrona usata dall'async_sessionmaker dell'app."""
    if not event.contains(session_class, "after_begin", _identita):
        event.listen(session_class, "after_begin", _identita)
