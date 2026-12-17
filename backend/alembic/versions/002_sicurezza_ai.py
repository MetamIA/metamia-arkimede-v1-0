"""Tracce AI e registro di audit append-only

Revision ID: 002
Revises: 001
Create Date: 2026-12-17

- tracce_ai: una riga per chiamata al modello (fabbrica app/ai/llm.py, AI-04), base del tetto di spesa;
- audit_log: registro append-only (SEC-14); UPDATE, DELETE e TRUNCATE sono rifiutati da un trigger;
"""
import sqlalchemy as sa
from alembic import op

revision = "002"
down_revision = "001"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "tracce_ai",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("funzione", sa.String(60), nullable=False),
        sa.Column("modello", sa.String(80), nullable=False),
        sa.Column("token_in", sa.Integer(), server_default="0"),
        sa.Column("token_out", sa.Integer(), server_default="0"),
        sa.Column("costo_eur", sa.Float(), server_default="0"),
        sa.Column("durata_ms", sa.Integer(), server_default="0"),
        sa.Column("esito", sa.String(20), nullable=False),
        sa.Column("creato_il", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_tracce_ai_creato_il", "tracce_ai", ["creato_il"])

    op.create_table(
        "audit_log",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("utente", sa.String(200), nullable=False),
        sa.Column("metodo", sa.String(10), nullable=False),
        sa.Column("percorso", sa.String(500), nullable=False),
        sa.Column("stato", sa.Integer(), nullable=False),
        sa.Column("ip", sa.String(64)),
        sa.Column("creato_il", sa.DateTime(timezone=True), server_default=sa.text("now()")),
    )
    op.create_index("ix_audit_log_creato_il", "audit_log", ["creato_il"])
    op.execute("""
        CREATE FUNCTION audit_solo_aggiunta() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'audit_log è append-only: % non ammesso', TG_OP;
        END $$;
    """)
    op.execute("CREATE TRIGGER audit_log_solo_aggiunta BEFORE UPDATE OR DELETE ON audit_log "
               "FOR EACH ROW EXECUTE FUNCTION audit_solo_aggiunta()")
    op.execute("CREATE TRIGGER audit_log_niente_truncate BEFORE TRUNCATE ON audit_log "
               "FOR EACH STATEMENT EXECUTE FUNCTION audit_solo_aggiunta()")



def downgrade():
    op.execute("DROP TABLE audit_log")
    op.execute("DROP FUNCTION audit_solo_aggiunta()")
    op.drop_table("tracce_ai")
