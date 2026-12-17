"""Isolamento per organizzazione: ruolo applicativo e Row Level Security (DB-04)

Revision ID: 004
Revises: 003
Create Date: 2026-12-17

- organizzazione: ogni tabella del metamodello riceve la colonna, valorizzata dall'identità della transazione
  (current_setting('app.organizzazione'), impostato da app/sicurezza/rls.py dal token dell'utente). I dati
  esistenti e quelli caricati dal proprietario senza identità (migrazioni, seed) vanno all'organizzazione
  predefinita «metamia» (ORGANIZZAZIONE_PREDEFINITA del backend).
- La colonna resta fuori dai modelli SQLAlchemy: le API restituiscono le stesse chiavi di prima.
- ruolo arkimede_app: il backend si collega con questo ruolo, che non possiede le tabelle ed è quindi soggetto
  alla RLS. Nasce NOLOGIN; password e accesso li dà la preparazione del compose (app/sicurezza/iniziale.py).
- solution_components.component_id diventa unico per organizzazione.
"""
from alembic import op

revision = "004"
down_revision = "003"
branch_labels = None
depends_on = None

RUOLO = "arkimede_app"
ORG = "current_setting('app.organizzazione', true)"
PREDEFINITA = "metamia"
TABELLE = ["capabilities", "applications", "technologies", "infrastructure", "snapshots", "changelogs", "farms",
           "machines", "solution_components", "settings", "context_diagram_interactions"]


def upgrade():
    op.execute(f"""
        DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{RUOLO}') THEN
                CREATE ROLE {RUOLO} NOLOGIN;
            END IF;
        END $$""")
    for t in TABELLE:
        op.execute(f"ALTER TABLE {t} ADD COLUMN organizzazione text NOT NULL "
                   f"DEFAULT coalesce(nullif({ORG}, ''), '{PREDEFINITA}')")
        op.execute(f"CREATE INDEX ix_{t}_organizzazione ON {t} (organizzazione)")
        op.execute(f"ALTER TABLE {t} ENABLE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY per_organizzazione ON {t} USING (organizzazione = {ORG}) WITH CHECK (organizzazione = {ORG})")
    op.execute("ALTER TABLE solution_components DROP CONSTRAINT solution_components_component_id_key")
    op.execute("ALTER TABLE solution_components ADD CONSTRAINT solution_components_org_component_key "
               "UNIQUE (organizzazione, component_id)")

    # permessi del ruolo applicativo: dati sì, schema no
    op.execute(f"GRANT USAGE ON SCHEMA public TO {RUOLO}")
    op.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {RUOLO}")
    op.execute(f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {RUOLO}")
    op.execute(f"REVOKE ALL ON alembic_version FROM {RUOLO}")
    op.execute(f"REVOKE UPDATE, DELETE ON audit_log, tracce_ai FROM {RUOLO}")  # registri: solo aggiunta
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO {RUOLO}")
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO {RUOLO}")


def downgrade():
    op.execute("ALTER TABLE solution_components DROP CONSTRAINT solution_components_org_component_key")
    op.execute("ALTER TABLE solution_components ADD CONSTRAINT solution_components_component_id_key UNIQUE (component_id)")
    for t in TABELLE:
        op.execute(f"DROP POLICY IF EXISTS per_organizzazione ON {t}")
        op.execute(f"ALTER TABLE {t} DISABLE ROW LEVEL SECURITY")
        op.execute(f"ALTER TABLE {t} DROP COLUMN organizzazione")
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM {RUOLO}")
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM {RUOLO}")
    op.execute(f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {RUOLO}")
    op.execute(f"REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM {RUOLO}")
    op.execute(f"REVOKE USAGE ON SCHEMA public FROM {RUOLO}")
