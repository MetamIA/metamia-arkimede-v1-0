"""Grafo del metamodello (DB-05): viste nodi e archi, attraversate con WITH RECURSIVE

Revision ID: 005
Revises: 004
Create Date: 2026-12-17

Le relazioni esistono già nell'inventario, come nomi separati da «;» nei campi (applications.technologies,
infrastructure.applications, farms.technologies…) o come chiavi (machines.farm_id). Le viste le rendono
esplicite come archi tra nodi, senza copiarle: il grafo è sempre allineato ai dati e non serve sincronizzarlo.
security_invoker: le viste leggono le tabelle con i permessi di chi interroga, quindi valgono le policy per
organizzazione della migrazione 004 (un arco non attraversa due organizzazioni: i join lo richiedono).
I nomi si confrontano senza maiuscole e spazi ai bordi; quelli che non trovano un nodo li elenca la vista
riferimenti_non_risolti (qualità dei dati).
"""
from alembic import op

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None

NODI = """
CREATE VIEW nodi WITH (security_invoker = true) AS
    SELECT 'applicazione'::text AS tipo, id, name AS etichetta, organizzazione FROM applications
    UNION ALL SELECT 'tecnologia', id, name, organizzazione FROM technologies
    UNION ALL SELECT 'infrastruttura', id, name, organizzazione FROM infrastructure
    UNION ALL SELECT 'farm', id, name, organizzazione FROM farms
    UNION ALL SELECT 'macchina', id, name, organizzazione FROM machines
    UNION ALL SELECT 'capability', id, concat_ws(' / ', l1, l2, l3), organizzazione FROM capabilities
    UNION ALL SELECT 'componente', id, name, organizzazione FROM solution_components
"""

# riferimenti testuali: (tabella, tipo del nodo, colonna con i nomi)
RIFERIMENTI = """
CREATE VIEW riferimenti WITH (security_invoker = true) AS
    SELECT 'applicazione'::text AS da_tipo, a.id AS da_id, 'technologies'::text AS campo, trim(v) AS nome, a.organizzazione
      FROM applications a, unnest(string_to_array(a.technologies, ';')) v
    UNION SELECT 'applicazione', a.id, 'primaryTechnologies', trim(v), a.organizzazione
      FROM applications a, unnest(string_to_array(a.primary_technologies, ';')) v
    UNION SELECT 'applicazione', a.id, 'mainApplication', trim(a.main_application), a.organizzazione
      FROM applications a WHERE coalesce(trim(a.main_application), '') <> ''
    UNION SELECT 'infrastruttura', i.id, 'applications', trim(v), i.organizzazione
      FROM infrastructure i, unnest(string_to_array(i.applications, ';')) v
    UNION SELECT 'farm', f.id, 'technologies', trim(v), f.organizzazione
      FROM farms f, unnest(string_to_array(f.technologies, ';')) v
"""

ARCHI = """
CREATE VIEW archi WITH (security_invoker = true) AS
    -- applicazione → tecnologia che usa
    SELECT DISTINCT r.da_tipo, r.da_id, 'tecnologia'::text AS a_tipo, t.id AS a_id, 'usa'::text AS relazione, r.organizzazione
      FROM riferimenti r JOIN technologies t ON lower(trim(t.name)) = lower(r.nome) AND t.organizzazione = r.organizzazione
     WHERE r.da_tipo = 'applicazione' AND r.campo IN ('technologies', 'primaryTechnologies')
    -- applicazione → applicazione principale di cui fa parte
    UNION SELECT r.da_tipo, r.da_id, 'applicazione', a.id, 'parte_di', r.organizzazione
      FROM riferimenti r JOIN applications a ON lower(r.nome) IN (lower(trim(a.name)), lower(trim(a.alias)))
                                            AND a.organizzazione = r.organizzazione AND a.id <> r.da_id
     WHERE r.campo = 'mainApplication'
    -- infrastruttura → applicazione o tecnologia che ospita
    UNION SELECT r.da_tipo, r.da_id, 'applicazione', a.id, 'ospita', r.organizzazione
      FROM riferimenti r JOIN applications a ON lower(r.nome) IN (lower(trim(a.name)), lower(trim(a.alias)))
                                            AND a.organizzazione = r.organizzazione
     WHERE r.da_tipo = 'infrastruttura'
    UNION SELECT r.da_tipo, r.da_id, 'tecnologia', t.id, 'ospita', r.organizzazione
      FROM riferimenti r JOIN technologies t ON lower(trim(t.name)) = lower(r.nome) AND t.organizzazione = r.organizzazione
     WHERE r.da_tipo = 'infrastruttura'
    -- farm → tecnologia su cui si basa
    UNION SELECT r.da_tipo, r.da_id, 'tecnologia', t.id, 'usa', r.organizzazione
      FROM riferimenti r JOIN technologies t ON lower(trim(t.name)) = lower(r.nome) AND t.organizzazione = r.organizzazione
     WHERE r.da_tipo = 'farm'
    -- macchina → farm di appartenenza
    UNION SELECT 'macchina', m.id, 'farm', m.farm_id, 'in', m.organizzazione FROM machines m
    -- applicazione → capability che supporta (processo L1/L2/L3)
    UNION SELECT 'applicazione', a.id, 'capability', c.id, 'supporta', a.organizzazione
      FROM applications a JOIN capabilities c ON c.organizzazione = a.organizzazione
       AND lower(trim(c.l1)) = lower(trim(a.process_l1)) AND lower(trim(c.l2)) = lower(trim(a.process_l2))
       AND lower(trim(c.l3)) = lower(trim(a.process_l3))
    -- applicazione → applicazione con cui interagisce (diagramma di contesto)
    UNION SELECT 'applicazione', s.id, 'applicazione', d.id, 'interagisce', x.organizzazione
      FROM context_diagram_interactions x
      JOIN applications s ON lower(trim(x.source)) IN (lower(trim(s.name)), lower(trim(s.alias))) AND s.organizzazione = x.organizzazione
      JOIN applications d ON lower(trim(x.target)) IN (lower(trim(d.name)), lower(trim(d.alias))) AND d.organizzazione = x.organizzazione
"""

NON_RISOLTI = """
CREATE VIEW riferimenti_non_risolti WITH (security_invoker = true) AS
    SELECT r.* FROM riferimenti r
     WHERE r.nome <> '' AND NOT EXISTS (
           SELECT 1 FROM nodi n WHERE n.organizzazione = r.organizzazione AND lower(trim(n.etichetta)) = lower(r.nome)
                                  AND n.tipo IN ('applicazione', 'tecnologia'))
       AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.organizzazione = r.organizzazione AND lower(trim(a.alias)) = lower(r.nome))
"""


def upgrade():
    for vista in (NODI, RIFERIMENTI, ARCHI, NON_RISOLTI):
        op.execute(vista)
    # i nomi si confrontano in minuscolo: indici sulle espressioni usate dai join
    op.execute("CREATE INDEX ix_technologies_nome ON technologies (organizzazione, lower(trim(name)))")
    op.execute("CREATE INDEX ix_applications_nome ON applications (organizzazione, lower(trim(name)))")
    op.execute("CREATE INDEX ix_applications_alias ON applications (organizzazione, lower(trim(alias)))")
    op.execute("GRANT SELECT ON nodi, riferimenti, archi, riferimenti_non_risolti TO arkimede_app")


def downgrade():
    op.execute("DROP VIEW IF EXISTS riferimenti_non_risolti, archi, riferimenti, nodi")
    for i in ("ix_technologies_nome", "ix_applications_nome", "ix_applications_alias"):
        op.execute(f"DROP INDEX IF EXISTS {i}")
