# 0007 · Supabase Auth nel compose, login e sessione nei cookie del BFF

**Contesto.** SEC-01: ARKimede non aveva login; l'ADR 0004 aveva preparato la verifica dei JWT nel backend
ma mancavano un identity provider e la pagina di accesso. Il prodotto si installa anche su un solo PC,
senza account esterni.

**Decisione.** Lo stesso schema di planneRINO (ADR 0007 di planneRINO), con gli stessi file:
- servizio `auth` con Supabase Auth (GoTrue v2.200.0) sul database locale (database `auth`, ruolo
  `supabase_auth_admin`), iscrizione libera disattivata;
- servizio `preparazione` (`python -m app.sicurezza.iniziale prepara`): chiave RSA 2048 nel volume
  `chiavi` (permessi 600), migrazioni, ruolo applicativo; servizio `utenti` per il primo utente, con
  l'organizzazione in `app_metadata.organizzazione`;
- pagina `/login`, route `api/auth/accesso`, `sessione`, `uscita`; token solo in cookie httpOnly; il BFF
  rinnova il token un minuto prima della scadenza, rifiuta con 403 le scritture da un'altra origine e
  aggiunge `Authorization` verso il backend; `proxy.ts` manda a `/login?da=` chi non ha sessione.

`auth.py`, `rls.py`, `iniziale.py`, `database.py`, `sessione.ts`, le route `api/auth/*` e `Uscita.tsx`
sono copie identiche di planneRINO (componente standard `auth-supabase` del framework). Le differenze di
prodotto stanno solo in `app/sicurezza/accesso.py` (dati e utente iniziali) e nell'aspetto della pagina
di login.

**Conseguenze.** Le 13 API che prima rispondevano senza credenziali ora rispondono 401 (bloccato nella
NRT). Le migrazioni non partono più all'avvio del backend ma nella preparazione. Per un IdP gestito si
cambiano `AUTH_*` (backend) e `AUTH_URL` (frontend). Mancano ruoli e gestione degli utenti. Integra
l'ADR 0004.
