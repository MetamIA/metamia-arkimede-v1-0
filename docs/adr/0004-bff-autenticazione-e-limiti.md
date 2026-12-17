# 0004 · BFF, autenticazione e limiti come in planneRINO

**Contesto.** Con il backend separato il browser non deve raggiungerlo direttamente, e il piano chiede
autenticazione (SEC-01), limiti di richiesta (SEC-04) e audit. planneRINO ha già queste parti,
verificate il 17 dicembre 2026.

**Decisione.** Copia di `frontend/src/app/api/[...path]/route.ts` (BFF che inoltra anche lo streaming)
e di `backend/app/sicurezza/` di planneRINO: JWT OIDC via JWKS con modalità locale dichiarata da
`/health/sicurezza`, SlowAPI come dipendenza globale (50 richieste in 10 s, 10 al minuto sugli
assistenti AI), audit append-only, intestazioni di sicurezza. Il backend non pubblica porte.

**Conseguenze.** Il pacchetto su un PC funziona senza login, come prima. Per l'uso in rete serve un
identity provider; login nel frontend e ruoli restano da fare (la NRT li tiene come obiettivi aperti).
