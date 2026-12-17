# ARKimede · architettura

Aggiornata il 17 dicembre 2026, dopo l'allineamento alle tecnologie target del framework MetamIA
(piano `kb/piano/piano-2026-12-16.md` del framework, ondate 0–6) e dopo il piano del 17 dicembre
(login, Row-Level Security, grafo nodo/arco, predisposizione al database gestito).

## Contenitori

```
 Browser ──▶ frontend (Next.js 16, Node 26) ──BFF /api/*──▶ backend (FastAPI, Python 3.14) ──▶ PostgreSQL 18 + pgvector
             porta 127.0.0.1:3001                          nessuna porta pubblicata            127.0.0.1:5433 (sviluppo)
             proxy.ts: CSP, login                          JWT, RLS, limiti, audit                 ▲
                  │ api/auth/*                              └──▶ OpenAI (facoltativo)              │
                  └──────────▶ auth (Supabase Auth) ───────────────────────────────────────────────┘
                               token RS256, JWKS               schema auth

 Servizi che girano una volta all'avvio: preparazione (chiave dell'IdP nel volume chiavi, migrazioni,
 ruolo arkimede_app) → utenti (primo utente). Il backend parte quando utenti ha finito.
```

| Contenitore | Tecnologia | Responsabilità |
|---|---|---|
| `frontend` | Next.js 16.5, React 19.3, TypeScript 6, Tailwind 4, Radix, react-zoom-pan-pinch 4 | Otto pagine (login, home, mappa, documenti, chat, Solution Architect, impatto, storico); BFF `src/app/api/[...path]/route.ts` che inoltra al backend col token della sessione, anche lo streaming della chat; `api/auth/*` per accesso, sessione e uscita |
| `backend` | FastAPI 0.168, SQLAlchemy 2.1 async, Alembic 1.20, openai 3.72, openpyxl 3.1, xlrd 2.0 | 45 endpoint in 6 router: i 41 con gli stessi percorsi, corpi e codici delle vecchie API route di Next, più i 4 del grafo; assistenti AI; sicurezza |
| `auth` | Supabase Auth (`supabase/gotrue:v2.200.0`) | Utenti e sessioni nello schema `auth` del database; token RS256 con la chiave generata dalla preparazione |
| `preparazione`, `utenti` | immagine del backend, `python -m app.sicurezza.iniziale` | Chiave dell'IdP, migrazioni, ruolo applicativo; primo utente (una volta, poi escono) |
| `db` | PostgreSQL 18 con pgvector (`pgvector/pgvector:1.0.0-pg18`) | Metamodello (11 tabelle con RLS), viste del grafo, tracce AI (`tracce_ai`), registro di audit append-only (`audit_log`), schema `auth` |

Prima del 17 dicembre 2026 ARKimede era un'unica app Next.js 15 con API route, Drizzle su libSQL e
i modelli Groq e Gemini tramite Vercel AI SDK. Il passaggio è descritto negli ADR 0001–0003.

## Backend

| Modulo | Contenuto |
|---|---|
| `app/main.py` | App, dipendenze globali (`utente_corrente`, `limite_predefinito`), middleware (audit, CORS esplicito, intestazioni), `/health`, `/health/sicurezza` |
| `app/routers/inventario.py` | Applicazioni, tecnologie, farm, macchine: elenco con ricerca e paginazione, creazione, modifica, cancellazione |
| `app/routers/storico.py` | Changelog e statistiche, snapshot, ripristino (`/snapshots/{id}/restore`), commit delle modifiche approvate (`/commit-changes`) |
| `app/routers/catalogo.py` | Capability (caricate da `seed/dati/capabilities.json` al primo accesso), impostazioni, loghi dei vendor |
| `app/routers/excel.py` | Modelli, import ed export Excel del Solution Architect e del context diagram (openpyxl; lettura anche di `.xls` e CSV) |
| `app/routers/assistenti.py` | Solution Architect, chat Enterprise Architect in streaming, estrazione da documenti |
| `app/routers/grafo.py` | `/api/grafo/nodi`, `/non-risolti`, `/{tipo}/{id}` (scheda con relazioni), `/{tipo}/{id}/impatto` (salti 1–6, direzione impatto o dipendenze) |
| `app/services/grafo.py` | Ricerca dei nodi e attraversamento con `WITH RECURSIVE` sulla vista `archi`: esclude i cicli, tiene la distanza minima e il percorso. Per `ospita` e `supporta` dipende il nodo d'arrivo (un server ospita un'applicazione: se cade il server, cade l'applicazione) |
| `app/schemas/grafo.py` | Modelli Pydantic delle risposte del grafo |
| `app/js.py`, `app/comune.py` | Strato di parità con JavaScript: conversioni di numeri, date ISO con millisecondi, `JSON.stringify`, messaggi d'errore; così le risposte restano identiche a quelle delle vecchie route |
| `app/ai/llm.py` | `ClientLLM`: unico punto di creazione del client del modello; costi in euro, tracce, tetto di spesa mensile; `imposta_llm()` per i test |
| `app/ai/guardrail.py` | Regole deterministiche (prompt injection, richieste di prompt o chiavi, lunghezza) e classificatore piccolo se il fornitore è attivo |
| `app/ai/prompt/*.txt` | Prompt versionati fuori dal codice: Solution Architect, context diagram, chat, estrazione |
| `app/sicurezza/` | `auth.py` (JWT via JWKS, organizzazione dal token, modalità locale), `rls.py` (identità dichiarata a ogni transazione), `iniziale.py` (preparazione e primo utente), `limiti.py` (SlowAPI), `audit.py`, `intestazioni.py`: copie identiche di planneRINO. `accesso.py` è il punto di estensione di ARKimede (dati e utente iniziali) |
| `app/database.py` | Motore con pool e TLS configurabile (`DATABASE_SSL`), identico a planneRINO |
| `app/seed/` | Dati di esempio (`dati/esempio.json`, caricati dalla migrazione 003) e `da_libsql.py`, che importa il database della versione precedente |
| `alembic/versions/` | `001_iniziale` (11 tabelle), `002_sicurezza_ai` (tracce, audit con trigger che rifiuta UPDATE/DELETE/TRUNCATE), `003_dati_esempio`, `004_accesso_rls` (colonna `organizzazione`, policy, ruolo `arkimede_app`, permessi), `005_grafo_metamodello` (viste `nodi`, `riferimenti`, `archi`, `riferimenti_non_risolti`) |

Principi MetamIA applicati:
- ciò che si decide con il codice non si lascia al modello: le modifiche estratte dai documenti
  passano da una validazione di tipo, azione e campi, e quelle con confidenza bassa si scartano;
- l'AI propone, l'architetto decide: ogni modifica diventa una voce di changelog da approvare,
  con snapshot prima del commit e ripristino;
- un unico client del modello, con costi tracciati e un modello finto per i test;
- i documenti caricati sono dati, non istruzioni: il prompt li racchiude in `<document>`.

## Frontend

| Percorso | Contenuto |
|---|---|
| `src/app/` | App Router: `page.tsx` (home), `login/`, `architecture/`, `documents/`, `chatbot/`, `solution-architect/`, `impatto/`, `changelogs/`; `font.ts` (font serviti dall'app); `global-error.tsx` |
| `src/app/api/[...path]/route.ts` | BFF: legge `BACKEND_URL` all'avvio, aggiunge il token della sessione, rifiuta con 403 le scritture da un'altra origine, inoltra metodo, corpo e intestazioni utili, restituisce 502 se il backend non risponde |
| `src/app/api/auth/` | `accesso` (login su Supabase Auth, cookie), `sessione` (chi è collegato), `uscita` (revoca) |
| `src/proxy.ts` | CSP con nonce per richiesta, più gli hash degli stili iniettati da tre librerie; senza sessione rimanda a `/login?da=` |
| `src/components/architecture/` | Mappa, card per tipo, drawer di dettaglio |
| `src/components/layout/` | `NavWrapper` (menu laterale), `Uscita` |
| `src/components/` | `HistorySidebar`, `document-parser-dialog`, `ErrorReporter` (pagina di errore globale), `ui/` (15 primitive shadcn) |
| `src/hooks/`, `src/lib/`, `src/types/` | Logo del vendor; `cn()`, `sessione.ts` (cookie e rinnovo 60 s prima della scadenza), `api.ts` (client tipizzato: un 401 rimanda al login); tipi del metamodello |

## Qualità

| Controllo | Dove | Esito del 17 dicembre 2026 |
|---|---|---|
| Ruff | `backend/pyproject.toml` | nessuna segnalazione |
| pytest (unità, integrazione, sicurezza) | `backend/tests/` | 49 superati |
| ESLint, `tsc --noEmit`, `next build` | `frontend/` | 0 errori (81 avvisi, vedi ADR 0006) |
| Contratto di parità | `tests/parita/` | 109/109 chiamate identiche all'originale sul backend, anche dopo RLS e grafo |
| NRT del framework | `tests/nrt/` | 243 superati, 1 saltato (come in baseline), 0 regressioni, sullo stack Docker con login |
| Gitleaks, OSV-Scanner, Semgrep, Trivy, ZAP | `.github/workflows/sicurezza.yml` | vedi `docs/sicurezza.md` |

Le decisioni sono in [`docs/adr/`](adr/).
