from sqlalchemy import Column, DateTime, Float, Integer, String
from sqlalchemy.sql import func

from app.database import Base


class TracciaAI(Base):
    """Una riga per ogni chiamata al modello: chi l'ha fatta, quanto è costata, com'è andata (AI-04)."""
    __tablename__ = "tracce_ai"
    id = Column(Integer, primary_key=True)
    funzione = Column(String(60), nullable=False)
    modello = Column(String(80), nullable=False)
    token_in = Column(Integer, default=0)
    token_out = Column(Integer, default=0)
    costo_eur = Column(Float, default=0.0)
    durata_ms = Column(Integer, default=0)
    esito = Column(String(20), nullable=False)
    creato_il = Column(DateTime(timezone=True), server_default=func.now(), index=True)
