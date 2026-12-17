"""Import di un database della versione precedente (libSQL, file /data/arkimede.db del volume `arkimede_dati`).

Uso (dal container del backend, con il file montato in /import):
    python -m app.seed.da_libsql /import/arkimede.db

Svuota le 11 tabelle del metamodello e le riempie con le righe del file, mantenendo gli id. Le colonne JSON
(`snapshots.data`, `changelogs.changes`) in libSQL sono testo JSON codificato due volte (Drizzle in modalità
json su un valore già serializzato): qui si toglie la codifica esterna, così le API restituiscono lo stesso testo.
"""
import asyncio
import json
import sqlite3
import sys

import sqlalchemy as sa

from app.database import engine
from app.seed import TABELLE, inserisci

DOPPIO_JSON = {"snapshots": "data", "changelogs": "changes"}


def leggi(percorso: str) -> dict[str, list[dict]]:
    sorgente = sa.create_engine("sqlite://", creator=lambda: sqlite3.connect(f"file:{percorso}?mode=ro", uri=True))
    con = sorgente.connect()
    presenti = set(sa.inspect(con).get_table_names())
    dati: dict[str, list[dict]] = {}
    for nome in TABELLE:
        if nome not in presenti:
            dati[nome] = []
            continue
        q = sa.select(sa.text("*")).select_from(sa.table(nome)).order_by(sa.column("id"))
        righe = [dict(r._mapping) for r in con.execute(q)]
        colonna = DOPPIO_JSON.get(nome)
        for r in righe:
            if colonna and isinstance(r.get(colonna), str):
                try:
                    interno = json.loads(r[colonna])
                    r[colonna] = interno if isinstance(interno, str) else json.dumps(interno, ensure_ascii=False,
                                                                                    separators=(",", ":"))
                except ValueError:
                    pass
        dati[nome] = righe
    con.close()
    sorgente.dispose()
    return dati


async def importa(percorso: str) -> dict[str, int]:
    dati = leggi(percorso)
    async with engine.begin() as conn:
        def esegui(c: sa.Connection):
            for nome in reversed(TABELLE):
                c.execute(sa.delete(sa.table(nome)))
            return inserisci(c, dati)

        return await conn.run_sync(esegui)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("uso: python -m app.seed.da_libsql <percorso di arkimede.db>")
    for tabella, n in asyncio.run(importa(sys.argv[1])).items():
        print(f"{tabella}: {n} righe")
