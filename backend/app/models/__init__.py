"""Modelli SQLAlchemy: metamodello (inventario), tracce delle chiamate AI e registro di audit."""
from app.models.audit import VoceAudit
from app.models.inventario import (
    Application,
    Capability,
    Changelog,
    ContextDiagramInteraction,
    Farm,
    Infrastructure,
    Machine,
    Setting,
    Snapshot,
    SolutionComponent,
    Technology,
)
from app.models.tracce import TracciaAI

__all__ = ["Application", "Capability", "Changelog", "ContextDiagramInteraction", "Farm", "Infrastructure", "Machine",
           "Setting", "Snapshot", "SolutionComponent", "Technology", "TracciaAI", "VoceAudit"]
