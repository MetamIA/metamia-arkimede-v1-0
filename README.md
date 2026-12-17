# ARKimede — l'Enterprise Architect digitale di MetamIA

ARKimede tiene la mappa del patrimonio IT di un'azienda: capability, applicazioni, tecnologie,
infrastruttura, farm e macchine. Sopra la mappa lavorano due assistenti AI. L'**Enterprise
Architect** risponde in italiano interrogando il database. Il **Solution Architect** progetta
l'infrastruttura di una nuova applicazione sul metamodello aziendale. Ogni modifica passa da uno
storico con snapshot ripristinabili.

Stato: prototipo funzionante, nato con l'editor Orchids e allineato il 17 dicembre 2026 alle
tecnologie target del framework MetamIA (frontend Next.js 16, backend FastAPI, PostgreSQL 18,
OpenAI). Non è pubblicato; l'autenticazione è pronta ma senza identity provider gira in modalità locale.

## In breve

- **Per chi**: architetti enterprise e IT manager che devono sapere che cosa c'è nel parco
  applicativo, come è collegato e che cosa cambia.
- **Che cosa fa**:
  - mostra una mappa navigabile del metamodello;
  - importa dati da Excel e da documenti (con estrazione AI);
  - risponde a domande sul patrimonio;
  - genera proposte di architettura per nuove applicazioni;
  - registra ogni modifica in uno storico approvabile e reversibile;
  - calcola l'impatto di un cambiamento sul grafo delle relazioni (chi dipende da che cosa).
- **Cosa non fa**:
  - non si collega a CMDB o strumenti di discovery: i dati entrano a mano, da Excel o da documenti;
  - non ha ancora ruoli né una pagina per gestire gli utenti: ogni utente vede e modifica tutti i
    dati della sua organizzazione (vedi [Sicurezza e dati](#sicurezza-e-dati)).
- **Fonti dei dati**: il metamodello di partenza è in `metamodello.xlsx`; i dati di esempio in
  `backend/app/seed/dati/`.
- **Installazione sul PC**: Docker Desktop e un avviatore a doppio clic, guida in
  [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt) (vedi «Avvio in locale»).

## Funzionalità

| Funzionalità | Cosa fa | Dove | Stato |
|---|---|---|---|
| Home | Ingresso alle quattro aree: mappa, Enterprise Architect AI, Solution Architect, storico | `/`, `frontend/src/app/page.tsx` | attiva |
| Mappa interattiva | Diagramma per livelli di applicazioni, tecnologie, infrastruttura, farm e macchine. Card per tipo, loghi dei vendor, drawer di dettaglio con modifica in linea | `/architecture`, `frontend/src/components/architecture/` | attiva |
| Import ed export Excel | Scarica e ricarica in Excel i componenti e le interazioni del Solution Architect; export dell'intero database | `api/solution-architect/excel/*`, `api/solution-architect/application/excel/*`, `/documents` | attiva |
| Parser di documenti | Il modello estrae applicazioni, tecnologie e infrastruttura da un documento caricato e scarta quelle con confidenza bassa; l'utente conferma prima dell'import | `/documents`, `frontend/src/components/document-parser-dialog.tsx`, `api/parse-document` | attiva (serve la chiave OpenAI) |
| Enterprise Architect AI | Chat in streaming: mette nel prompt il database (farm on-premise, cloud e ibride, elenco delle applicazioni, relazioni del grafo) e risponde in italiano, con risposte formattate in Markdown. Storico delle conversazioni nel browser | `/chatbot`, `api/chat`, `frontend/src/components/HistorySidebar.tsx` | attiva (serve la chiave OpenAI) |
| Solution Architect | Genera i componenti di soluzione e il context diagram di un'applicazione sul metamodello. Tabella modificabile con import ed export Excel | `/solution-architect`, `api/solution-architect/*` | attiva (serve la chiave OpenAI) |
| Storico modifiche | Modifiche in attesa, approvate e applicate. Commit con snapshot preventivo, statistiche, snapshot e ripristino | `/changelogs`, `api/changelogs/*`, `api/commit-changes`, `api/snapshots/*` | attiva |
| Analisi d'impatto | Per un'applicazione, una tecnologia, un server, una farm o una capability: chi ne dipende e da che cosa dipende, fino a 6 livelli, con il percorso di ogni dipendenza e i riferimenti che non trovano un elemento | `/impatto`, `api/grafo/*`, `backend/app/services/grafo.py` | attiva |
| Accesso | Pagina di login, sessione in cookie `httpOnly`, uscita dal menu; ogni utente vede solo i dati della sua organizzazione | `/login`, `frontend/src/app/api/auth/*`, servizio `auth` del compose | attiva |

## Architettura

```
Browser ── frontend: Next.js 16 (React 19, TypeScript 6, Tailwind 4, Radix), Node 26
             │  pagine: login · home · architecture · documents · chatbot · solution-architect · impatto · changelogs
             │  proxy.ts: CSP con nonce, senza sessione rimanda a /login
             │
             ├─ api/auth/* (accesso, sessione, uscita) ──► auth: Supabase Auth (GoTrue), token RS256
             │
             └─ BFF src/app/api/[...path] ──► backend: FastAPI (Python 3.14), nessuna porta pubblicata
                  (token dal cookie)            │  45 endpoint /api/*, JWT verificato sulle chiavi pubbliche (JWKS)
                                                ├──► PostgreSQL 18 + pgvector: 11 tabelle con Row-Level Security
                                                │    per organizzazione, viste del grafo, tracce AI, audit
                                                └──► OpenAI (gpt-5.4-mini; facoltativo, tetto di spesa)
```

Nel compose i servizi partono in quest'ordine: `db` → `preparazione` (chiave dell'IdP, migrazioni,
ruolo applicativo) → `auth` → `utenti` (primo utente) → `backend` → `frontend`.

Dettagli in [`docs/architettura.md`](docs/architettura.md), decisioni in [`docs/adr/`](docs/adr/).

| Componente | Tecnologia | Ruolo | Classe MetamIA |
|---|---|---|---|
| Mappa interattiva | React 19, react-zoom-pan-pinch | Diagramma navigabile del patrimonio | specifico (`ark-map`) |
| Drawer di dettaglio | Radix Dialog | Scheda dell'entità con relazioni e modifica | hybrid (`detail-drawer`), riusato da seraFINANCE |
| BFF | Route handler di Next | Inoltro di tutte le chiamate `/api` al backend, streaming compreso | da planneRINO |
| API del metamodello | FastAPI, SQLAlchemy 2.1 async | CRUD di tutte le entità, con le risposte delle vecchie API route | specifico (`ark-metamodel`) |
| Strato di parità JS | `app/js.py`, `app/comune.py` | Numeri, date, `JSON.stringify` e messaggi d'errore come in JavaScript | nuovo |
| Enterprise Architect AI | `ClientLLM` (OpenAI) | Risposte sul database | specifico (`ark-ea-chatbot`) |
| Solution Architect | `ClientLLM` (OpenAI), openpyxl | Infrastruttura generata sul metamodello, Excel | specifico (`ark-solution-architect`) |
| Parser documenti | `ClientLLM` (OpenAI) | Estrazione strutturata da documenti | hybrid (`doc-ingestion`) |
| Changelog e snapshot | FastAPI | Commit, storico, ripristino | specifico (`ark-changelog`) |
| Sicurezza | PyJWT, SlowAPI | JWT RS256, limiti, audit, intestazioni | da planneRINO |
| Accesso | Supabase Auth, BFF con cookie | Login, sessione, rinnovo, uscita, preparazione dell'avvio | standard (`auth-supabase`), da planneRINO |
| Isolamento per organizzazione | PostgreSQL RLS | Ogni query vede solo le righe dell'organizzazione dell'utente | hybrid (`db-rls`): nucleo da planneRINO, criterio diverso |
| Grafo d'impatto | Viste SQL, `WITH RECURSIVE` | Nodi e archi ricavati dalle tabelle, attraversamento fino a 6 livelli | specifico (`ark-grafo-impatto`) |

### Flusso principale

1. L'utente apre la mappa: la pagina chiama `/api/...`; il BFF inoltra al backend, che legge PostgreSQL.
2. Una modifica fatta nel drawer diventa una voce di changelog «in attesa».
3. Dallo storico l'utente approva. `api/commit-changes` salva uno snapshot e applica le modifiche;
   lo snapshot è ripristinabile da `api/snapshots/{id}/restore`.
4. Una domanda all'Enterprise Architect AI arriva in `api/chat`: guardrail sull'ultimo messaggio,
   poi il backend mette nel prompt la sintesi del database e le relazioni dirette del grafo (fino a 600)
   e risponde in streaming; il frontend mostra la risposta in Markdown (react-markdown, senza HTML grezzo).

### Database

Undici tabelle (`backend/app/models/inventario.py`, migrazione `001_iniziale`):

| Gruppo | Tabelle |
|---|---|
| Metamodello | `capabilities`, `applications`, `technologies`, `infrastructure`, `farms`, `machines` |
| Soluzioni | `solution_components`, `context_diagram_interactions` |
| Storico | `snapshots`, `changelogs` |
| Altro | `settings` |

Più `tracce_ai` (ogni chiamata al modello) e `audit_log` (ogni scrittura, append-only), dalla
migrazione `002_sicurezza_ai`. I dati di esempio li carica la migrazione `003_dati_esempio`.

La migrazione `004_accesso_rls` aggiunge a ogni tabella la colonna `organizzazione` e una policy di
Row-Level Security: il backend si collega con il ruolo `arkimede_app`, che non è proprietario delle
tabelle, e a ogni transazione dichiara l'organizzazione dell'utente (`app.organizzazione`). Una riga
di un'altra organizzazione non si legge e non si scrive, anche se una query dimentica il filtro.
La colonna non è nei modelli: le risposte delle API restano quelle di prima.

La migrazione `005_grafo_metamodello` crea quattro viste, sempre soggette alla RLS:

| Vista | Contenuto |
|---|---|
| `nodi` | Applicazioni, tecnologie, infrastruttura, farm, macchine, capability, componenti di soluzione |
| `riferimenti` | I nomi scritti nei campi separati da `;` (es. tecnologie di un'applicazione) |
| `archi` | Relazioni risolte: `usa`, `parte_di`, `ospita`, `in`, `supporta`, `interagisce` |
| `riferimenti_non_risolti` | Nomi che non trovano un elemento (refusi, tecnologie non censite) |

I nodi e gli archi sono derivati: si modificano le tabelle come prima e il grafo si aggiorna da solo.

## Struttura del repository

| Percorso | Contenuto |
|---|---|
| `frontend/src/app/` | Pagine (App Router) compresi `login/` e `impatto/`, `font.ts`, `global-error.tsx`, BFF `api/[...path]/route.ts`, sessione `api/auth/` (accesso, sessione, uscita) |
| `frontend/src/proxy.ts` | CSP con nonce per richiesta; senza sessione rimanda a `/login` |
| `frontend/src/components/` | Mappa e drawer (`architecture/`), `layout/` (`NavWrapper`, `Uscita`), `HistorySidebar`, `document-parser-dialog`, `ErrorReporter`, 15 primitive shadcn in `ui/` |
| `frontend/src/hooks/`, `lib/`, `types/` | Logo del vendor; `cn()`, `sessione.ts` (cookie e rinnovo), `api.ts` (client tipizzato del grafo); tipi del metamodello |
| `frontend/components.json` | Configurazione shadcn, come negli altri prodotti |
| `backend/app/routers/` | `inventario`, `storico`, `catalogo`, `excel`, `assistenti`, `grafo` |
| `backend/app/services/` | `grafo.py`: ricerca dei nodi, relazioni, attraversamento ricorsivo |
| `backend/app/schemas/` | Modelli Pydantic delle risposte del grafo |
| `backend/app/ai/` | Client del modello, guardrail, prompt in file |
| `backend/app/sicurezza/` | Autenticazione (`auth.py`), RLS per transazione (`rls.py`), preparazione dell'avvio (`iniziale.py`), punto di estensione del prodotto (`accesso.py`), limiti, audit, intestazioni |
| `backend/app/seed/` | Dati di esempio e importazione dalla versione libSQL (`da_libsql.py`) |
| `backend/alembic/` | Migrazioni: `001` tabelle, `002` sicurezza AI, `003` dati di esempio, `004` RLS per organizzazione, `005` grafo |
| `backend/tests/` | Test di unità, integrazione e sicurezza |
| `tests/parita/` | Contratto di parità con le vecchie API route (109 chiamate) |
| `tests/nrt/` | NRT del framework MetamIA, con la baseline della versione precedente |
| `tests/agnostico/` | Prova dell'utente agnostico |
| `docs/` | Architettura, sicurezza, ADR |
| `.github/workflows/` | `ci` (lint, test, build), `sicurezza` (Gitleaks, OSV, Semgrep, Trivy, ZAP), `nrt` |
| `docker-compose.yml`, `*/Dockerfile` | Pacchetto di installazione: interfaccia su http://localhost:3001 |
| `avvia-arkimede.bat`, `ferma-arkimede.bat`, `migra-database-pg18.bat` | Avviatori a doppio clic per Windows |
| [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt) | Installazione passo passo su Windows |
| `metamodello.xlsx` | Metamodello di partenza |

## Avvio in locale

### Uso quotidiano sul PC (avviatore a doppio clic)

È il pacchetto di installazione di ARKimede, sullo stesso schema degli altri prodotti MetamIA:
Docker Desktop più un avviatore a doppio clic (`.bat`) che controlla Docker, prepara la
configurazione e avvia l'app.

1. Installare **Docker Desktop** (Windows o Mac) e attivare nelle sue impostazioni «Start Docker
   Desktop when you sign in». Su Windows la guida è [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt).
2. Scaricare questo repository e fare doppio clic su **`avvia-arkimede.bat`** (Windows). Su Mac e
   Linux si usa la procedura «Con Docker, da terminale».
3. La prima volta si apre `backend\.env`: scrivere la chiave OpenAI e salvare. Senza chiave si
   naviga il metamodello; gli assistenti AI rispondono che il modello non è configurato. Poi si
   costruiscono le immagini (5–15 minuti, una volta sola) e si apre il browser su
   http://localhost:3001, con i dati di esempio già caricati.
4. **Primo accesso.** La finestra dell'avviatore mostra email e password del primo utente
   (`admin@metamia.local`, password generata alla prima preparazione). Per sceglierle prima del primo
   avvio: `PRIMO_UTENTE_EMAIL` e `PRIMO_UTENTE_PASSWORD` (almeno 12 caratteri) in `backend/.env`.
   Per rileggerle:

```bash
docker compose run --rm --no-deps --entrypoint cat utenti /chiavi/primo-utente.txt
```

I servizi ripartono da soli quando si riaccende il PC; per fermare tutto: `ferma-arkimede.bat`
(su Mac e Linux `docker compose stop`). La porta 3001 non si scontra con gli altri prodotti MetamIA
(seraFINANCE 3000, planneRINO 3002, LAWrance 3003, LeanO 3010).

**Aggiornamento dalla versione con libSQL.** Al primo avvio della nuova versione l'avviatore trova i
dati vecchi (volume `arkimede_dati`) e propone di copiarli nel nuovo database; si può rifare con
`migra-database-pg18.bat`, che sostituisce i dati del nuovo database. Su Mac e Linux:

```bash
docker compose up -d --build --wait db backend
```

```bash
docker compose run --rm --no-deps -v arkimede_dati:/import:ro backend python -m app.seed.da_libsql /import/arkimede.db
```

Il vecchio `.env.local` (chiavi Groq e Gemini) non serve più.

### Con Docker, da terminale

```bash
cp backend/.env.example backend/.env    # chiave OpenAI facoltativa
```

```bash
docker compose up -d --build            # http://localhost:3001
```

Le migrazioni non le applica più il backend all'avvio: le esegue il servizio `preparazione`, che
genera anche la chiave RS256 dell'IdP (volume `chiavi`) e crea il ruolo `arkimede_app`; poi `utenti`
crea il primo utente. Le credenziali si leggono come al punto 4 qui sopra.

**Database gestito (PostgreSQL 18 con pgvector).** Il compose usa il database in Docker; per uno
gestito basta cambiare la connessione, senza toccare il codice:

1. `DATABASE_URL` del servizio `preparazione` con l'utente proprietario dello schema, quella del
   `backend` con `arkimede_app` (password in `RUOLO_APP_PASSWORD`);
2. `DATABASE_SSL=verify-full` e, se il certificato non è di una CA pubblica, `DATABASE_SSL_CA` con il
   percorso del certificato montato nel container (`require` cifra senza verificare il server);
3. togliere il servizio `db` e le sue dipendenze.

Le migrazioni restano separate dall'avvio: `docker compose run --rm preparazione`.

### Senza Docker

1. Avvia il database (PostgreSQL 18 su `127.0.0.1:5433`):

```bash
docker compose up -d db
```

2. Prepara e avvia il backend:

```bash
cd backend
python3.14 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                    # chiave OpenAI facoltativa
alembic upgrade head
uvicorn app.main:app --reload --port 8000   # modalità locale: senza AUTH_JWKS_URL non serve il login
```

3. Avvia il frontend, da un altro terminale:

```bash
cd frontend
npm ci
npm run dev        # http://localhost:3001, il BFF inoltra a http://127.0.0.1:8000
```

Gli altri comandi del frontend sono `npm run build`, `npm run start`, `npm run lint` e
`npm run typecheck`.

## Configurazione

**Backend**: variabili in `backend/.env`, lette da `app/config.py`; il modello commentato è
`backend/.env.example`. Una variabile lasciata vuota vale come non impostata.

| Variabile | Default | A cosa serve |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://arkimede:arkimede@127.0.0.1:5433/arkimede` | Database; in Docker la imposta `docker-compose.yml` |
| `FORNITORE_AI` | `openai` | `nessuno` spegne il modello: risposte come senza chiave (prove, CI) |
| `OPENAI_API_KEY` | — | Chiave OpenAI per chat, Solution Architect e parser |
| `OPENAI_BASE_URL` | — | Endpoint compatibile (proxy aziendale, Azure OpenAI, simulatore di prova) |
| `MODELLO_RAPIDO`, `MODELLO_RAGIONAMENTO`, `MODELLO_GUARDRAIL` | `gpt-5.4-mini`, `gpt-5.4-mini`, `gpt-5.4-nano` | Modelli per livello |
| `TIMEOUT_LLM_S` | `60` | Attesa massima di una risposta del modello |
| `TETTO_SPESA_MENSILE_EUR` | `20` | Oltre questa spesa nel mese gli assistenti si fermano |
| `DATABASE_SSL`, `DATABASE_SSL_CA` | — | TLS verso un database gestito: `disable`, `require`, `verify-full` |
| `AUTH_JWKS_URL`, `AUTH_ISSUER`, `AUTH_AUDIENCE` | in Docker: Supabase Auth del compose | Verifica dei token; vuote = modalità locale senza login (solo sviluppo) |
| `PRIMO_UTENTE_EMAIL`, `PRIMO_UTENTE_PASSWORD`, `PRIMO_UTENTE_ORGANIZZAZIONE` | `admin@metamia.local`, generata, `metamia` | Primo utente creato all'avvio |
| `LIMITE_API`, `LIMITE_AGENTI` | `50 per 10 seconds`, `10/minute` | Limiti di richiesta per client |
| `CORS_ORIGINI` | `http://localhost:3001,http://127.0.0.1:3001` | Origini ammesse |

**Frontend**: `BACKEND_URL` (default `http://127.0.0.1:8000`) e `AUTH_URL` (Supabase Auth), lette
all'avvio dal BFF.
**Pacchetto Docker**: `ARKIMEDE_HOST` in `.env` alla radice (default `127.0.0.1`; `0.0.0.0` apre
l'app alla rete, da fare solo con un identity provider configurato).

Le chiavi vanno solo in `backend/.env`, che non va mai committato.

## Test e collaudo

| Prova | Comando | Esito del 17 dicembre 2026 |
|---|---|---|
| Test del backend (unità, integrazione, sicurezza) | `cd backend && pytest -q` (con `DATABASE_URL` su un PostgreSQL 18 migrato) | 49 superati (RLS per organizzazione, grafo, accesso compresi) |
| Lint | `ruff check .` nel backend; `npm run lint` e `npm run typecheck` nel frontend | 0 errori (81 avvisi ESLint, vedi ADR 0006) |
| Contratto di parità con le vecchie API route | `python tests/parita/contratto.py <url>` poi `--confronta tests/parita/attesi.json` | 109/109 identiche sul backend e attraverso il BFF |
| NRT del framework | `node tests/nrt/motore/esegui.mjs` con lo stack avviato e `NRT_EMAIL`/`NRT_PASSWORD` del primo utente | 243 superati, 1 saltato (come in baseline), 0 regressioni, due giri |
| Scansioni di sicurezza | `.github/workflows/sicurezza.yml` | vedi [`docs/sicurezza.md`](docs/sicurezza.md) |

La NRT confronta l'app con la baseline registrata sulla versione precedente (Next.js 15 e libSQL):
pagine, intestazioni, schermate, API, flussi chiave, controlli di sicurezza. I controlli di sicurezza
che ora passano (CSP, intestazioni, limiti, lockfile, container non root…) sono bloccati nella
baseline: se tornano indietro la NRT fallisce.

### Prova dell'utente agnostico

In `tests/agnostico/` c'è il pacchetto di prova del framework MetamIA: un modello interpreta **Ing.
Stefano Marini**, enterprise architect di una compagnia assicurativa italiana, che non conosce il
prodotto, lo usa dal browser come in una giornata di lavoro (6 casi d'uso realistici) e dà un voto da
1 a 10 a ognuna delle 16 funzionalità, raggruppate in 6 sezioni. Le medie le calcola il codice; il
report (`tests/agnostico/esiti/<data>/report.md`) contiene voti, motivazioni, difetti trovati ed errori
tecnici, e `tests/agnostico/storico.json` conserva i voti di ogni prova.

```bash
cd tests/agnostico && npm install && npm run prova
```

Senza credito per OpenAI, chat e pipeline si provano con il simulatore (Claude risponde al posto del
modello): `docker compose -f docker-compose.yml -f tests/agnostico/llm-simulato.compose.yml up -d`
manda le chiamate del backend al simulatore; i passi sono in `tests/agnostico/README.md`, «Modelli AI
simulati». Il motore è una copia identica di `standard/tester` del framework: non va modificato qui.

### Allineamento alle tecnologie target (17 dicembre 2026)

Ondate 0–6 del piano del framework (`kb/piano/piano-2026-12-16.md`), con un controllo a ogni passo:
contratto di parità, pytest e NRT.

| Area | Prima | Dopo |
|---|---|---|
| Runtime | Node 18–22 | Node 26 (frontend), Python 3.14 (backend) |
| Frontend | Next.js 15 con API route, React 19.0, `html2canvas`, build con controlli spenti | Next.js 16.5, React 19.3, TypeScript 6, BFF, CSP con nonce, font locali, ESLint 10, `html2canvas-pro`, dipendenze fissate con lockfile |
| Backend | API route di Next con Drizzle | FastAPI 0.168, SQLAlchemy 2.1 async, Alembic, strato di parità JS |
| AI | Vercel AI SDK con Groq e Gemini | `openai` 3.72 con client unico, tracce e tetto di spesa, guardrail, prompt in file |
| Database | libSQL (Turso o file nel volume) | PostgreSQL 18 con pgvector, tracce AI e audit append-only; importazione dei dati vecchi |
| Sicurezza | nessuna | OIDC (modalità locale senza IdP), limiti, audit, guardrail, intestazioni, container non root |
| Qualità | nessun test, 63 errori TypeScript | 38 test, contratto di parità, NRT, Ruff, ESLint, 3 workflow |

Rimandati, con motivo: login nel frontend, ruoli e Row-Level Security (servono un identity provider);
lettura degli Excel nel backend al posto di exceljs nel browser (exceljs non ha più versioni, vedi
`osv-scanner.toml`); avvisi di ESLint delle regole del React Compiler (nessun errore); RAG sul
metamodello per la chat, che oggi mette tutto il database nel prompt.

### Accesso, isolamento per organizzazione e grafo d'impatto (17 dicembre 2026, seconda parte)

| Voce del piano | Cosa è stato fatto |
|---|---|
| SEC-01 identity provider e login | Supabase Auth (GoTrue) nel compose con chiave RS256 generata all'avvio; il backend verifica i token sul JWKS; pagina `/login`, sessione in cookie `httpOnly` gestita dal BFF, rinnovo automatico, controllo dell'origine (CSRF), uscita dal menu |
| DB-04 Row-Level Security | Colonna `organizzazione` e policy su 11 tabelle; il backend usa il ruolo `arkimede_app` e dichiara l'organizzazione a ogni transazione |
| DB-05 nodo/arco | Viste `nodi`, `riferimenti`, `archi`, `riferimenti_non_risolti`; servizio e API `/api/grafo`; pagina `/impatto` |
| DB-06 database gestito | Predisposizione: TLS configurabile, pool, migrazioni separate dall'avvio, procedura documentata; il database resta in Docker |
| Struttura comune | `components/layout/`, `lib/api.ts`, `services/`, `schemas/`, `components.json` come in planneRINO |

Le 13 API che prima rispondevano senza credenziali ora rispondono 401: la NRT ha bloccato il
miglioramento nella baseline.

## Rilascio

Non pubblicato: nel team Vercel MetamIA non c'è un progetto ARKimede. Il ramo principale è `main`.

Per pubblicarlo servono:
1. un PostgreSQL 18 gestito con pgvector;
2. un hosting per il backend FastAPI e uno per il frontend Next.js (`BACKEND_URL` all'avvio);
3. il servizio Supabase Auth (o un altro IdP con JWKS RS256: `AUTH_JWKS_URL`, `AUTH_ISSUER`,
   `AUTH_AUDIENCE`) raggiungibile dal BFF, con la sua chiave in un volume persistente;
4. le origini ammesse in `CORS_ORIGINI`.

## Componenti MetamIA

Framework: [metamia-component-framework-v1.0](https://github.com/MetamIA/metamia-component-framework-v1.0),
prodotto `arkimede`. Per la scheda completa di un componente: `node tools/kb.mjs component <id>` nel
framework.

Componenti nati in ARKimede (origine):

| Componente | Classe | File nel prodotto | Note |
|---|---|---|---|
| `detail-drawer` | hybrid | `frontend/src/components/architecture/detail-drawer.tsx`, `farm-detail-drawer.tsx`, `frontend/src/app/solution-architect/EditableTableCell.tsx` | Pannello di dettaglio e celle modificabili; ripreso da seraFINANCE |
| `ark-metamodel` | specifico | `backend/app/models/inventario.py`, `backend/app/routers/inventario.py`, `backend/alembic/versions/` | Metamodello: 11 tabelle |
| `ark-map` | specifico | `frontend/src/app/architecture/page.tsx`, `frontend/src/components/architecture/` | Mappa delle applicazioni, capability, tecnologie, infrastruttura |
| `ark-changelog` | specifico | `frontend/src/app/changelogs/`, `backend/app/routers/storico.py` | Changelog con snapshot |
| `ark-solution-architect` | specifico | `frontend/src/app/solution-architect/`, `backend/app/routers/assistenti.py` | Solution Architect |
| `ark-ea-chatbot` | specifico | `backend/app/routers/assistenti.py`, `backend/app/ai/prompt/chat_sistema.txt` | Chatbot sull'architettura |
| `ark-logo-resolver` | specifico | `backend/app/routers/catalogo.py`, `frontend/src/hooks/use-brand-logo.ts` | Risolutore dei loghi dei vendor |
| `excel-io` | specifico | `backend/app/routers/excel.py` | Import ed export Excel (openpyxl, xlrd) |
| `doc-upload-dialog` | specifico | `frontend/src/app/documents/page.tsx`, `frontend/src/components/document-parser-dialog.tsx` | Caricamento di documenti con conferma |

Componenti ripresi da altri prodotti:

| Componente | Classe | File nel prodotto | Note |
|---|---|---|---|
| `util-cn` | standard | `frontend/src/lib/utils.ts` | Utility `cn()` |
| `global-error` | standard | `frontend/src/app/global-error.tsx` | Pagina di errore globale, uguale a LeanO |
| `ui-shadcn-kit` | standard | `frontend/src/components/ui/` | 15 primitive shadcn identiche a LeanO |
| `ds-metamia-tokens` | standard | `frontend/src/app/globals.css` | Token di design MetamIA |
| `home-hero` | hybrid | `frontend/src/app/page.tsx`, `frontend/src/components/layout/NavWrapper.tsx`, `frontend/src/app/layout.tsx` | Home sullo schema di LeanO |
| `chat-interface` | hybrid | `frontend/src/app/chatbot/`, `frontend/src/components/HistorySidebar.tsx` | Chat sullo schema di LeanO; `HistorySidebar`, nato qui, è riusato da seraFINANCE |
| `doc-ingestion` | hybrid | `backend/app/routers/assistenti.py` (`/parse-document`), `backend/app/ai/prompt/parse_documento.txt` | Estrazione dai documenti sullo schema di LAWrance |
| BFF, CSP con nonce, sicurezza del backend, client LLM | da planneRINO | `frontend/src/app/api/[...path]/route.ts`, `frontend/src/proxy.ts`, `backend/app/sicurezza/`, `backend/app/ai/llm.py` | La CSP aggiunge gli hash degli stili delle librerie |

`frontend/src/components/ErrorReporter.tsx` non è più una copia di `orchids-tooling` di LeanO: la
strumentazione dell'editor Orchids è stata tolta (vedi `docs/sicurezza.md`).

Servizi esterni: OpenAI (`ext-openai`).

## Sicurezza e dati

Controlli, modalità di autenticazione e scansioni sono in [`docs/sicurezza.md`](docs/sicurezza.md).
In breve:

- **Autenticazione.** Con Docker il login è sempre attivo: Supabase Auth emette token RS256, il
  backend li verifica sulle chiavi pubbliche, il browser tiene solo cookie `httpOnly`. La modalità
  locale senza login resta per lo sviluppo con `uvicorn` (nessun `AUTH_JWKS_URL`). Mancano ruoli e
  gestione degli utenti da interfaccia.
- **Isolamento.** Ogni utente appartiene a un'organizzazione (`app_metadata.organizzazione` nel
  token) e la Row-Level Security del database gli mostra solo quella. Il primo utente e i dati
  esistenti sono di `metamia`.
- **Segreti nella storia di git.** Il file `.env` creato da Orchids, con le chiavi di Turso, Google
  Gemini, OpenAI, Anthropic e Groq, è stato tracciato in git dal commit `c376c65` ed eliminato a
  dicembre 2026. Resta leggibile nei commit precedenti, quindi quelle chiavi vanno considerate
  compromesse:
  1. revocarle tutte presso i fornitori e chiudere il database Turso di Orchids se non serve;
  2. ripulire la storia di git (`git filter-repo`), perché toglierlo dal commit corrente non basta.

  Finché la storia non è pulita, il job `segreti` della CI fallisce.
- **Dati trattati.** Il database contiene solo dati di architettura IT; i dati attuali sono di esempio.
- **Dati verso il fornitore AI.** La chat invia un riassunto del database a OpenAI, il parser il
  testo dei documenti. Con dati aziendali reali bisogna valutare i termini d'uso e la residenza dei
  dati del fornitore.

## Limiti noti e decisioni

- **Utenti.** Si crea solo il primo utente; per altri utenti o altre organizzazioni serve per ora
  l'API di amministrazione di Supabase Auth.
- **Riferimenti per nome.** Il grafo collega gli elementi tramite i nomi scritti nei campi separati
  da `;`: un refuso o una tecnologia non censita diventa un riferimento non risolto (57 nei dati di
  esempio, quasi tutti tecnologie delle farm), elencato in fondo alla pagina Impatto.
- **Chat e dimensione dei dati.** L'Enterprise Architect mette il database nel prompt (fino a 300
  applicazioni e 600 relazioni, oltre le quali lo dichiara): con inventari grandi servirebbe un recupero
  mirato (RAG o strumenti SQL). Per le catene di dipendenze lunghe la pagina Impatto resta il riferimento.
- **Dati di esempio.** Farm e macchine hanno `Type` e `Hosting` vuoti, come nell'originale (il seed
  scriveva chiavi sbagliate): lasciati così per parità. Per questo la chat classifica le farm anche da
  fornitore, nome e località, come le card della mappa.
- **exceljs nel browser.** La lettura e scrittura degli Excel nella pagina documenti usa exceljs 4.4,
  senza aggiornamenti dal 2024; va spostata sul backend, che ha già openpyxl.
- **Pacchetto di installazione.** Gli avviatori `.bat` non sono firmati e non sono stati provati su
  un PC Windows vero; la migrazione dei dati è stata provata in Docker su Linux.
- **Design system.** Il tema Tailwind è quello del template Orchids, non ancora allineato alla
  palette MetamIA.
- Le decisioni prese durante l'allineamento sono in [`docs/adr/`](docs/adr/), con le differenze
  volute rispetto alla versione precedente nell'ADR 0006.
