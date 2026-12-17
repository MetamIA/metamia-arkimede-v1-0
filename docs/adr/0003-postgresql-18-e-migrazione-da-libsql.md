# 0003 · PostgreSQL 18 e migrazione da libSQL

**Contesto.** I dati stavano in un file libSQL (Turso in sviluppo, volume `arkimede_dati` nel
pacchetto). Il target è PostgreSQL 18 con pgvector, comune ai prodotti MetamIA.

**Decisione.** Schema in Alembic (`001_iniziale`: 11 tabelle, chiavi esterne e indici come
nell'originale; date come testo ISO, per restare identiche nelle risposte). I dati di esempio li
carica la migrazione `003_dati_esempio`. `app/seed/da_libsql.py` importa il file della versione
precedente: legge in sola lettura, toglie la doppia codifica JSON di `snapshots.data` e
`changelogs.changes` (Drizzle salvava `JSON.stringify` di una stringa), sostituisce i dati e riallinea
le sequenze. Su Windows lo lancia `migra-database-pg18.bat`, proposto da `avvia-arkimede.bat`.

**Conseguenze.** Il volume vecchio resta finché l'utente non lo cancella. Come in libSQL, cancellare una
farm che ha macchine fallisce (chiave esterna): l'originale rispondeva 500 e così il nuovo. Nessuna
transazione fra un'istruzione e l'altra, come nell'originale; il commit delle modifiche approvate
mantiene lo snapshot preventivo.
