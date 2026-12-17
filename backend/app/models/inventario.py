"""Metamodello di ARKimede: le 11 tabelle dello schema Drizzle originale, con gli stessi nomi di colonna.

Ogni colonna ha due nomi: quello SQL (snake_case, come in libSQL) e la chiave JSON delle API, che è il
nome della proprietà nello schema Drizzle (`applicationOwner`, `Type`, `Hosting`…). L'ordine delle colonne
è quello dello schema originale: conta, perché snapshot e changelog salvano le righe come testo JSON.
Date e orari restano testo ISO 8601 (come scritti dall'app originale), `changes` e `data` restano il testo
JSON salvato dall'app originale: le API li restituiscono identici.
"""
from sqlalchemy import Column, Float, ForeignKey, Integer, Text

from app.database import Base


def testo(nome: str, **kw):
    return Column(nome, Text, **kw)


class Capability(Base):
    __tablename__ = "capabilities"
    id = Column(Integer, primary_key=True)
    l0 = testo("l0", nullable=False)
    l1 = testo("l1", nullable=False)
    l2 = testo("l2", nullable=False)
    l3 = testo("l3", nullable=False)
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Application(Base):
    __tablename__ = "applications"
    id = Column(Integer, primary_key=True)
    alias = testo("alias", nullable=False)
    name = testo("name", nullable=False)
    description = testo("description")
    technologies = testo("technologies")
    applicationOwner = testo("application_owner")
    area = testo("area")
    licensingModel = testo("licensing_model")
    cotsCustom = testo("cots_custom")
    status = testo("status")
    target = testo("target")
    cloud = testo("cloud")
    processL1 = testo("process_l1")
    processL2 = testo("process_l2")
    processL3 = testo("process_l3")
    notes = testo("notes")
    mainApplication = testo("main_application")
    layerL0 = testo("layer_l0")
    primaryTechnologies = testo("primary_technologies")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Technology(Base):
    __tablename__ = "technologies"
    id = Column(Integer, primary_key=True)
    name = testo("name", nullable=False)
    category = testo("category")
    vendor = testo("vendor")
    version = testo("version")
    iconName = testo("icon_name")
    layerL0 = testo("layer_l0")
    processL1 = testo("process_l1")
    processL2 = testo("process_l2")
    processL3 = testo("process_l3")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Infrastructure(Base):
    __tablename__ = "infrastructure"
    id = Column(Integer, primary_key=True)
    name = testo("name", nullable=False)
    Type = testo("Type")
    location = testo("location")
    specifications = testo("specifications")
    applications = testo("applications")
    status = testo("status")
    notes = testo("notes")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Snapshot(Base):
    __tablename__ = "snapshots"
    id = Column(Integer, primary_key=True)
    createdAt = testo("created_at", nullable=False)
    description = testo("description")
    data = testo("data", nullable=False)
    changesCount = Column("changes_count", Integer, nullable=False)


class Changelog(Base):
    __tablename__ = "changelogs"
    id = Column(Integer, primary_key=True)
    createdAt = testo("created_at", nullable=False)
    actionType = testo("action_type", nullable=False)
    entityType = testo("entity_type", nullable=False)
    entityId = Column("entity_id", Integer)
    entityAlias = testo("entity_alias")
    changes = testo("changes", nullable=False)
    confidence = Column("confidence", Float)
    snapshotId = Column("snapshot_id", Integer, ForeignKey("snapshots.id"))
    status = testo("status", nullable=False, server_default="pending")


class Farm(Base):
    __tablename__ = "farms"
    id = Column(Integer, primary_key=True)
    name = testo("name", nullable=False)
    Type = testo("Type")
    location = testo("location")
    Hosting = testo("Hosting")
    provider = testo("provider")
    description = testo("description")
    technologies = testo("technologies")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Machine(Base):
    __tablename__ = "machines"
    id = Column(Integer, primary_key=True)
    farmId = Column("farm_id", Integer, ForeignKey("farms.id"), nullable=False)
    name = testo("name", nullable=False)
    hostname = testo("hostname")
    Type = testo("Type")
    os = testo("os")
    cpu = testo("cpu")
    ramGb = testo("ram_gb")
    storageGb = testo("storage_gb")
    ipAddress = testo("ip_address")
    provider = testo("provider")
    status = testo("status")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class SolutionComponent(Base):
    __tablename__ = "solution_components"
    id = Column(Integer, primary_key=True)
    componentId = testo("component_id", nullable=False, unique=True)
    componentType = testo("component_type", nullable=False)
    name = testo("name", nullable=False)
    description = testo("description")
    layer = testo("layer")
    environment = testo("environment")
    ipAddress = testo("ip_address")
    hostname = testo("hostname")
    os = testo("os")
    cpu = testo("cpu")
    ramGb = testo("ram_gb")
    storageGb = testo("storage_gb")
    location = testo("location")
    provider = testo("provider")
    networkZone = testo("network_zone")
    vlan = testo("vlan")
    target = testo("target")
    port = testo("port")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class Setting(Base):
    __tablename__ = "settings"
    id = Column(Integer, primary_key=True)
    category = testo("category", nullable=False)
    value = testo("value", nullable=False)
    sheet = testo("sheet")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)


class ContextDiagramInteraction(Base):
    __tablename__ = "context_diagram_interactions"
    id = Column(Integer, primary_key=True)
    source = testo("source", nullable=False)
    target = testo("target", nullable=False)
    interaction = testo("interaction", nullable=False)
    direction = testo("direction", nullable=False)
    readWrite = testo("read_write", nullable=False)
    description = testo("description")
    createdAt = testo("created_at", nullable=False)
    updatedAt = testo("updated_at", nullable=False)
