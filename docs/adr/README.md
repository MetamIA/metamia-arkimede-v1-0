# Registro delle decisioni (ADR)

Formato: contesto, decisione, conseguenze. Una decisione superata non si cancella: si segna «sostituita da».

| N. | Decisione | Stato | Data |
|---|---|---|---|
| [0001](0001-backend-fastapi-con-contratto-di-parita.md) | Backend FastAPI al posto delle API route di Next, verificato con un contratto di parità | accettata | 2026-12-17 |
| [0002](0002-client-llm-unico-openai.md) | Un solo client del modello, OpenAI, al posto di Groq e Gemini | accettata | 2026-12-17 |
| [0003](0003-postgresql-18-e-migrazione-da-libsql.md) | PostgreSQL 18 al posto di libSQL, con importazione dei dati della versione precedente | accettata | 2026-12-17 |
| [0004](0004-bff-autenticazione-e-limiti.md) | BFF, autenticazione OIDC con modalità locale e limiti come in planneRINO | accettata, integrata da 0007 | 2026-12-17 |
| [0005](0005-csp-con-nonce-hash-e-font-locali.md) | CSP con nonce, hash per gli stili delle librerie, font serviti dall'app | accettata | 2026-12-17 |
| [0006](0006-differenze-dichiarate.md) | Differenze dichiarate rispetto alla versione precedente | accettata | 2026-12-17 |
| [0007](0007-supabase-auth-e-login.md) | Supabase Auth nel compose, login e sessione nei cookie del BFF | accettata | 2026-12-17 |
| [0008](0008-row-level-security-per-organizzazione.md) | Row-Level Security per organizzazione | accettata | 2026-12-17 |
| [0009](0009-grafo-nodo-arco-con-viste.md) | Grafo nodo/arco come viste sulle tabelle esistenti | accettata | 2026-12-17 |
| [0010](0010-predisposizione-database-gestito.md) | Predisposizione a un PostgreSQL gestito | accettata | 2026-12-17 |
