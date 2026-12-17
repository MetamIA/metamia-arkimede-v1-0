"""Dati di esempio al primo avvio

Revision ID: 003
Revises: 002
Create Date: 2026-12-17

Prende il posto dei seed Drizzle e del file /data/.seed-fatto dell'originale: Alembic esegue la revisione una
volta sola, quindi i dati dimostrativi entrano solo nel database nuovo. Per portare i dati di un'installazione
precedente si usa app.seed.da_libsql, che sostituisce questi.
"""
from alembic import op

from app.seed import carica_esempio

revision = "003"
down_revision = "002"
branch_labels = None
depends_on = None


def upgrade():
    carica_esempio(op.get_bind())


def downgrade():
    pass
