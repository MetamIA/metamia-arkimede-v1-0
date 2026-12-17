# 0010 · Predisposizione a un PostgreSQL gestito

**Contesto.** DB-06: in produzione il database dovrebbe essere gestito (backup, alta disponibilità).
Per ora ARKimede si installa su un PC e il database resta in Docker.

**Decisione.** Solo predisposizione, con lo stesso codice di planneRINO (`app/database.py`,
`alembic/env.py`):
- `DATABASE_URL` standard; `DATABASE_SSL` = `disable`, `require` o `verify-full`, con `DATABASE_SSL_CA`
  per una CA privata; pool configurabile;
- migrazioni separate dall'avvio del backend (servizio `preparazione`), così si possono lanciare una
  volta sola verso il database gestito;
- ruolo applicativo distinto dal proprietario dello schema.

**Conseguenze.** Il passaggio è un cambio di configurazione, descritto nel README; non è stato provato
su un servizio gestito reale.
