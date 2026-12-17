"""Dati di ARKimede su PostgreSQL: dati di esempio (migrazione 003) e import da un database libSQL esistente.

- `esempio.json` contiene i dati dimostrativi che l'app originale caricava al primo avvio con i seed Drizzle
  (applicazioni, tecnologie, infrastruttura, farm, macchine), con gli stessi id;
- `importa_libsql` copia un file arkimede.db (libSQL/SQLite) della versione precedente nelle tabelle Postgres.
"""
import json
from pathlib import Path

import sqlalchemy as sa

DATI = Path(__file__).resolve().parent / "dati"

# ordine di inserimento compatibile con le chiavi esterne (farm prima delle macchine, snapshot prima dei changelog)
TABELLE = ("capabilities", "applications", "technologies", "infrastructure", "snapshots", "changelogs", "farms",
           "machines", "solution_components", "settings", "context_diagram_interactions")


def tabella(nome: str, colonne) -> sa.TableClause:
    return sa.table(nome, *[sa.column(c) for c in colonne])


def riallinea_sequenze(conn: sa.Connection) -> None:
    """setval(sequence, MAX(id)) per ogni tabella, dopo insert con id espliciti: query dall'ORM, mai da stringhe."""
    for nome in TABELLE:
        massimo = sa.select(sa.func.max(sa.column("id"))).select_from(sa.table(nome)).scalar_subquery()
        vuota = sa.select(sa.func.count()).select_from(sa.table(nome)).scalar_subquery() == 0
        sequenza = sa.func.pg_get_serial_sequence(nome, "id")
        # tabella vuota: il prossimo id è 1 (setval(…, 1, false)); altrimenti MAX(id) + 1
        conn.execute(sa.select(sa.func.setval(sequenza, sa.func.coalesce(massimo, 1), sa.not_(vuota))))


def inserisci(conn: sa.Connection, dati: dict[str, list[dict]]) -> dict[str, int]:
    conteggi = {}
    for nome in TABELLE:
        righe = dati.get(nome) or []
        if righe:
            conn.execute(sa.insert(tabella(nome, righe[0].keys())), righe)
        conteggi[nome] = len(righe)
    riallinea_sequenze(conn)
    return conteggi


def carica_esempio(conn: sa.Connection) -> dict[str, int]:
    return inserisci(conn, json.loads((DATI / "esempio.json").read_text(encoding="utf-8")))
