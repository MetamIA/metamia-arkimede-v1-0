"""Metamodello di ARKimede: le 11 tabelle dello schema Drizzle originale (libSQL) su PostgreSQL

Revision ID: 001
Revises:
Create Date: 2026-12-17

Stessi nomi di tabelle e colonne dell'originale; date e orari restano testo ISO 8601, `snapshots.data` e
`changelogs.changes` restano il testo JSON scritto dall'app. Le chiavi esterne sono quelle di libSQL, che le
applicava (PRAGMA foreign_keys = 1): una farm con macchine non si cancella.
"""
import sqlalchemy as sa
from alembic import op

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def _t(nome, **kw):
    return sa.Column(nome, sa.Text(), **kw)


def _id():
    return sa.Column("id", sa.Integer(), primary_key=True)


def _date():
    return [_t("created_at", nullable=False), _t("updated_at", nullable=False)]


def upgrade():
    op.create_table("capabilities", _id(), *[_t(c, nullable=False) for c in ("l0", "l1", "l2", "l3")], *_date())
    op.create_table(
        "applications", _id(), _t("alias", nullable=False), _t("name", nullable=False),
        *[_t(c) for c in ("description", "technologies", "application_owner", "area", "licensing_model", "cots_custom",
                          "status", "target", "cloud", "process_l1", "process_l2", "process_l3", "notes",
                          "main_application", "layer_l0", "primary_technologies")],
        *_date(),
    )
    op.create_table(
        "technologies", _id(), _t("name", nullable=False),
        *[_t(c) for c in ("category", "vendor", "version", "icon_name", "layer_l0", "process_l1", "process_l2",
                          "process_l3")],
        *_date(),
    )
    op.create_table(
        "infrastructure", _id(), _t("name", nullable=False),
        *[_t(c) for c in ("Type", "location", "specifications", "applications", "status", "notes")],
        *_date(),
    )
    op.create_table(
        "snapshots", _id(), _t("created_at", nullable=False), _t("description"), _t("data", nullable=False),
        sa.Column("changes_count", sa.Integer(), nullable=False),
    )
    op.create_table(
        "changelogs", _id(), _t("created_at", nullable=False), _t("action_type", nullable=False),
        _t("entity_type", nullable=False), sa.Column("entity_id", sa.Integer()), _t("entity_alias"),
        _t("changes", nullable=False), sa.Column("confidence", sa.Float()),
        sa.Column("snapshot_id", sa.Integer(), sa.ForeignKey("snapshots.id")),
        _t("status", nullable=False, server_default="pending"),
    )
    op.create_table(
        "farms", _id(), _t("name", nullable=False),
        *[_t(c) for c in ("Type", "location", "Hosting", "provider", "description", "technologies")],
        *_date(),
    )
    op.create_table(
        "machines", _id(), sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=False),
        _t("name", nullable=False),
        *[_t(c) for c in ("hostname", "Type", "os", "cpu", "ram_gb", "storage_gb", "ip_address", "provider", "status")],
        *_date(),
    )
    op.create_table(
        "solution_components", _id(), _t("component_id", nullable=False, unique=True),
        _t("component_type", nullable=False), _t("name", nullable=False),
        *[_t(c) for c in ("description", "layer", "environment", "ip_address", "hostname", "os", "cpu", "ram_gb",
                          "storage_gb", "location", "provider", "network_zone", "vlan", "target", "port")],
        *_date(),
    )
    op.create_table("settings", _id(), _t("category", nullable=False), _t("value", nullable=False), _t("sheet"),
                    *_date())
    op.create_table(
        "context_diagram_interactions", _id(),
        *[_t(c, nullable=False) for c in ("source", "target", "interaction", "direction", "read_write")],
        _t("description"), *_date(),
    )
    op.create_index("ix_machines_farm_id", "machines", ["farm_id"])
    op.create_index("ix_changelogs_snapshot_id", "changelogs", ["snapshot_id"])


def downgrade():
    for t in ("context_diagram_interactions", "settings", "solution_components", "machines", "farms", "changelogs",
              "snapshots", "infrastructure", "technologies", "applications", "capabilities"):
        op.drop_table(t)
