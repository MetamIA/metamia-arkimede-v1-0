from sqlalchemy import Column, DateTime, Integer, String
from sqlalchemy.sql import func

from app.database import Base


class VoceAudit(Base):
    """Registro di audit append-only (SEC-14): il database rifiuta UPDATE e DELETE (migrazione 002)."""
    __tablename__ = "audit_log"
    id = Column(Integer, primary_key=True)
    utente = Column(String(200), nullable=False)
    metodo = Column(String(10), nullable=False)
    percorso = Column(String(500), nullable=False)
    stato = Column(Integer, nullable=False)
    ip = Column(String(64))
    creato_il = Column(DateTime(timezone=True), server_default=func.now(), index=True)
