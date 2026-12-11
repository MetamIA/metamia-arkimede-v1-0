# ARKimede — l'Enterprise Architect digitale di MetamIA

ARKimede tiene la mappa del patrimonio IT di un'azienda: capability, applicazioni, tecnologie,
infrastruttura, farm e macchine. Sopra la mappa lavorano due assistenti AI. L'**Enterprise
Architect** risponde in italiano interrogando il database. Il **Solution Architect** progetta
l'infrastruttura di una nuova applicazione sul metamodello aziendale. Ogni modifica passa da uno
storico con snapshot ripristinabili.

Stato: prototipo funzionante, nato con l'editor Orchids. Non è pubblicato e non ha autenticazione.

## In breve

- **Per chi**: architetti enterprise e IT manager che devono sapere che cosa c'è nel parco
  applicativo, come è collegato e che cosa cambia.
- **Che cosa fa**:
  - mostra una mappa navigabile del metamodello;
  - importa dati da Excel e da documenti (con estrazione AI);
  - risponde a domande sul patrimonio;
  - genera proposte di architettura per nuove applicazioni;
  - registra ogni modifica in uno storico approvabile e reversibile.
- **Cosa non fa**:
  - non si collega a CMDB o strumenti di discovery: i dati entrano a mano, da Excel o da documenti;
  - non gestisce utenti né permessi.
- **Fonti dei dati**: il metamodello di partenza è in `metamodello.xlsx`; i dati di esempio in
  `src/db/seeds/`.
- **Installazione sul PC**: Docker Desktop e un avviatore a doppio clic, guida in
  [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt) (vedi «Avvio in locale»).

## Funzionalità

| Funzionalità | Cosa fa | Dove | Stato |
|---|---|---|---|
| Home | Ingresso alle quattro aree: mappa, Enterprise Architect AI, Solution Architect, storico | `/`, `src/app/page.tsx` | attiva |
| Mappa interattiva | Diagramma per livelli di applicazioni, tecnologie, infrastruttura, farm e macchine. Card per tipo, loghi dei vendor, drawer di dettaglio con modifica in linea | `/architecture`, `src/components/architecture/` | attiva |
| Import ed export Excel | Scarica e ricarica capability e metamodello in Excel | `api/capabilities/excel`, `api/solution-architect/excel/*` | attiva |
| Parser di documenti | Gemini estrae applicazioni, tecnologie e infrastruttura da un documento caricato; l'utente conferma prima dell'import | `/documents`, `src/components/document-parser-dialog.tsx`, `api/parse-document` | attiva (serve la chiave Gemini) |
| Enterprise Architect AI | Chat in streaming: riassume nel prompt l'intero database e risponde in italiano. Storico delle conversazioni nel browser | `/chatbot`, `api/chat`, `src/components/HistorySidebar.tsx` | attiva (serve una chiave Groq o Gemini) |
| Solution Architect | Genera i componenti di soluzione di un'applicazione sul metamodello. Tabella modificabile con import ed export Excel | `/solution-architect`, `api/solution-architect/*`, `api/solution-components/*` | attiva (serve la chiave Groq) |
| Immagine di architettura | Genera un'immagine dell'architettura con una funzione edge Supabase | `api/generate-architecture-image`, `api/internal/generate-image` | dipende da una funzione Supabase esterna |
| Storico modifiche | Modifiche in attesa, approvate e applicate. Commit atomico, statistiche, snapshot e ripristino | `/changelogs`, `api/changelogs/*`, `api/commit-changes`, `api/snapshots/*` | attiva |
| Reset del database | Svuota le tabelle e ricarica le impostazioni di base | `POST api/reset-db` | attiva, **senza protezione** (vedi Sicurezza) |

## Architettura

```
Browser ── Next.js 15 (App Router, React 19, Tailwind 4, shadcn/ui, framer-motion)
             │  pagine: home · architecture · documents · chatbot · solution-architect · changelogs
             │
             ├─ API route di Next (src/app/api/*)  ── Drizzle ORM ──►  Turso / libSQL (SQLite distribuito)
             │     CRUD del metamodello, changelog e snapshot, Excel, loghi
             │
             ├─ api/chat, api/solution-architect  ── Vercel AI SDK ──►  Groq (Llama 3.3 70B)
             │                                                         └─ riserva: Google Gemini 2.0 Flash
             ├─ api/parse-document               ── Vercel AI SDK ──►  Google Gemini (estrazione strutturata)
             └─ api/generate-architecture-image  ───────────────────►  funzione edge Supabase generate-image
```

| Componente | Tecnologia | Ruolo | Classe MetamIA |
|---|---|---|---|
| Mappa interattiva | React 19, framer-motion | Diagramma navigabile del patrimonio | specifico (`ark-map`) |
| Drawer di dettaglio | Radix Sheet | Scheda dell'entità con relazioni e modifica | hybrid (`detail-drawer`), riusato da seraFINANCE |
| Enterprise Architect AI | Vercel AI SDK, Groq, Gemini | Risposte sul database | specifico (`ark-ea-chatbot`) |
| Solution Architect | Vercel AI SDK, Groq | Infrastruttura generata sul metamodello | specifico (`ark-solution-architect`) |
| Parser documenti | Gemini | Estrazione strutturata da documenti | hybrid (`doc-ingestion`) |
| API del metamodello | Next API route, Drizzle | CRUD di tutte le entità | hybrid (`be-next-fullstack`) |
| Changelog e snapshot | Next API route | Commit, storico, ripristino | specifico (`ark-changelog`) |
| Metamodello | Turso / libSQL | 11 tabelle | specifico (`ark-metamodel`) |

### Flusso principale

1. L'utente apre la mappa: la pagina legge le entità dalle API route, che interrogano Turso con Drizzle.
2. Una modifica fatta nel drawer diventa una voce di changelog «in attesa».
3. Dallo storico l'utente approva. `api/commit-changes` applica le modifiche in una transazione e
   salva uno snapshot, ripristinabile da `api/snapshots/[id]/restore`.
4. Una domanda all'Enterprise Architect AI arriva in `api/chat`. La route legge tutto il database,
   lo riassume nel prompt e risponde in streaming con Groq; senza chiave Groq passa a Gemini.

### Database

Undici tabelle in `src/db/schema.ts`:

| Gruppo | Tabelle |
|---|---|
| Metamodello | `capabilities`, `applications`, `technologies`, `infrastructure`, `farms`, `machines` |
| Soluzioni | `solution_components` |
| Storico | `snapshots`, `changelogs` |
| Altro | `settings`, `context_diagram_interactions` |

Le migrazioni sono in `drizzle/` (dalla 0000 alla 0007).

## Struttura del repository

| Percorso | Contenuto |
|---|---|
| `src/app/` | Pagine (App Router): `page.tsx` home, `architecture/`, `documents/`, `chatbot/`, `solution-architect/`, `changelogs/`; `global-error.tsx` |
| `src/app/api/` | 28 API route: entità del metamodello, `chat`, `solution-architect/*`, `parse-document`, `changelogs/*`, `commit-changes`, `snapshots/*`, `logo/[identifier]`, `generate-architecture-image`, `internal/generate-image`, `settings`, `reset-db` |
| `src/components/architecture/` | Mappa, card per tipo, drawer di dettaglio |
| `src/components/ui/` | 15 primitive shadcn/ui usate dall'app |
| `src/components/` | `HistorySidebar`, `NavWrapper`, `document-parser-dialog`, `ErrorReporter` (Orchids) |
| `src/db/` | Client Drizzle (`index.ts`), schema (`schema.ts`), dati di esempio (`seeds/`) |
| `src/hooks/use-brand-logo.ts` | Logo del vendor a partire dal nome |
| `src/lib/utils.ts` | Utility `cn()` (copia standard del framework) |
| `src/types/enterprise.ts` | Tipi del metamodello |
| `src/visual-edits/` | Integrazione dell'editor visuale Orchids |
| `drizzle/`, `drizzle.config.ts` | Migrazioni e configurazione di drizzle-kit (dialetto Turso) |
| `metamodello.xlsx`, `excel_data.json`, `extract_excel.js`, `align_db_final.js` | Metamodello di partenza e script usati per allinearlo al database |
| `db_dump.sql` | Dump SQL del database |
| `AI_PROVIDERS_SETUP.md` | Note sulla configurazione dei provider AI (Groq, Gemini) |
| `docker-compose.yml`, `Dockerfile`, `.dockerignore` | Pacchetto di installazione: app su http://localhost:3001, database libSQL in un file nel volume `dati` |
| `scripts/docker-avvio.sh` | Avvio nel container: `drizzle-kit push`, seed solo al primo avvio, `next start` |
| `.env.docker.example` | Modello di `.env.local` per il pacchetto: chiavi Groq e Gemini |
| `avvia-arkimede.*`, `ferma-arkimede.*` | Avviatori a doppio clic per Windows (`.bat`), Mac (`.command`) e Linux (`.sh`) |
| [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt) | Installazione passo passo su Windows |

## Avvio in locale

### Uso quotidiano sul PC (avviatore a doppio clic)

È il pacchetto di installazione di ARKimede, sullo stesso schema di seraFINANCE: Docker Desktop
più un avviatore a doppio clic. Non è un file `.exe`: l'avviatore è uno script (`.bat` su Windows)
che controlla Docker, prepara la configurazione e avvia l'app.

1. Installare **Docker Desktop** (Windows o Mac) e attivare nelle sue impostazioni «Start Docker
   Desktop when you sign in». Su Windows la guida è [`INSTALLA-WINDOWS.txt`](INSTALLA-WINDOWS.txt).
2. Scaricare questo repository e fare doppio clic su **`avvia-arkimede.bat`** (Windows) o
   **`avvia-arkimede.command`** (Mac; su Linux `./avvia-arkimede.sh`).
3. La prima volta si apre `.env.local`: scrivere la chiave Groq (piano gratuito) e, se c'è, quella
   di Gemini, poi salvare. Senza chiavi si naviga il metamodello; chat, Solution Architect e parser
   restano spenti. Poi si costruisce l'immagine (5–10 minuti, una volta sola) e si apre il browser
   su http://localhost:3001, con i dati di esempio già caricati.

Il pacchetto **non usa il file `.env` del repository** (contiene chiavi da ruotare, vedi «Sicurezza
e dati»): `.dockerignore` lo esclude dall'immagine e le chiavi si leggono solo da `.env.local`, che
`.gitignore` esclude. Il database è un file libSQL nel volume Docker `dati`, non Turso. I servizi
ripartono da soli quando si riaccende il PC; per fermare tutto: `ferma-arkimede.bat` o `.command`.
La porta 3001 non si scontra con gli altri prodotti MetamIA (seraFINANCE 3000, planneRINO 3002,
LAWrance 3003, LeanO 3010).

### Con Docker, da terminale

```bash
cp .env.docker.example .env.local      # chiavi facoltative
docker compose up -d --build           # http://localhost:3001
```

L'immagine si costruisce con `ARKIMEDE_BUILD_TOLLERANTE=1`, che in `next.config.ts` spegne i
controlli TypeScript ed ESLint della build (errori preesistenti, vedi «Limiti noti e decisioni»):
fuori da Docker i controlli restano attivi. `drizzle-kit` e `tsx` non sono fra le dipendenze del
progetto e si installano solo nell'immagine.

### Senza Docker

Prerequisiti:
- Node 18.18 o superiore (richiesto da Next 15);
- un database libSQL: un account Turso, oppure un semplice file SQLite locale.

1. Installa le dipendenze:

```bash
npm install
```

2. Configura le variabili in `.env.local` (vedi [Configurazione](#configurazione)). Per lavorare
   senza Turso basta un file locale:

```bash
printf 'TURSO_CONNECTION_URL=file:./arkimede.db\nTURSO_AUTH_TOKEN=locale\n' >> .env.local
```

3. Crea le tabelle e carica i dati di esempio:

```bash
set -a; . ./.env.local; set +a
npx drizzle-kit push
for f in src/db/seeds/*.ts; do npx -y tsx "$f"; done
```

4. Avvia l'app:

```bash
npm run dev        # http://localhost:3000 (Turbopack)
```

Gli altri comandi sono `npm run build`, `npm run start` (produzione) e `npm run lint`.
`npm run build` oggi si ferma sui controlli TypeScript ed ESLint per errori già presenti nel
codice: vedi [Limiti noti e decisioni](#limiti-noti-e-decisioni).

## Configurazione

| Variabile | Obbligatoria | Default | A cosa serve |
|---|---|---|---|
| `TURSO_CONNECTION_URL` | sì | — | Indirizzo del database libSQL (`libsql://…` per Turso, `file:…` in locale) |
| `TURSO_AUTH_TOKEN` | con Turso | — | Token del database Turso |
| `GROQ_API_KEY` | per chat e Solution Architect | — | Modello Llama 3.3 70B su Groq |
| `GOOGLE_GENERATIVE_AI_API_KEY` | per il parser e come riserva della chat | — | Gemini 2.0 Flash |
| `NEXT_PUBLIC_BASE_URL` | no | `http://localhost:3000` | Indirizzo dell'app, usato per chiamare la route interna di generazione immagini |
| `ARKIMEDE_BUILD_TOLLERANTE` | no | — | Con `1` la build non si ferma sugli errori TypeScript ed ESLint; la imposta solo il `Dockerfile` |
| `ARKIMEDE_HOST` | no | `127.0.0.1` | Pacchetto Docker: interfaccia su cui ascolta l'app; `0.0.0.0` per aprirla alla rete |

Nel pacchetto Docker `TURSO_CONNECTION_URL` punta al file `/data/arkimede.db` del volume e non si
cambia da `.env.local`.

Le chiavi vanno solo in `.env.local`, che non va mai committato.

## Test e collaudo

- **Test automatici**: c'è un solo test, `src/app/chatbot/page.test.tsx` (Vitest e Testing
  Library, con `useChat` simulato). Oggi **non si può eseguire**: `vitest`, `@vitejs/plugin-react`,
  `jsdom` e `@testing-library/react` non sono fra le dipendenze di `package.json`.
- **Controlli statici**: `npx tsc --noEmit` segnala 63 errori preesistenti; anche `npm run lint`
  segnala errori preesistenti.
- **Collaudo manuale**: con il database popolato dai seed, le sei pagine si aprono e mostrano i
  dati. La sanatoria di dicembre 2026 è stata verificata con screenshot desktop e mobile identici
  pixel per pixel prima e dopo, e con output di build identico.
- **Cosa manca**: test delle API route, un test end-to-end della mappa e dello storico, un runner
  di test configurato.

### Pacchetto di installazione

Verifica dell'11 dicembre 2026, in un container Linux con Docker 29 (non su un PC Windows):

| Prova | Esito |
|---|---|
| Costruzione dell'immagine e avvio | 3 min 14 s; tabelle create da `drizzle-kit push`, 6 seed caricati |
| Pagine aperte nel browser (home, architettura, documenti, chatbot, Solution Architect, storico) | 6 su 6 con i dati; 3 icone dei loghi a 404, che Google non ha per quei domini (non dipende dal pacchetto) |
| Chat senza chiavi | risponde con il messaggio che indica quale chiave configurare |
| `avvia-arkimede.sh` da zero (volume e `.env.local` cancellati, immagine già costruita) | crea `.env.local` dal modello, pronto in 7 s, 20 applicazioni |
| `ferma-arkimede.sh`, poi di nuovo l'avviatore | ancora 20 applicazioni: i seed non si ripetono |
| `avvia-arkimede.bat`, `ferma-arkimede.bat` | controllati solo nella sintassi (blocchi e parentesi), non eseguiti su Windows |

Dalla prova: il client libSQL si crea all'import dei moduli, quindi la build ha bisogno di un
indirizzo di database (un file usa e getta); `npm install` richiede `--legacy-peer-deps` perché
`react` è fissato a 19.0.0, sotto il minimo dichiarato da `@ai-sdk/react`.

## Rilascio

Non pubblicato: nel team Vercel MetamIA non c'è un progetto ARKimede. Il ramo principale è `main`.

Per pubblicarlo servono:
1. un database Turso di produzione;
2. le variabili della tabella [Configurazione](#configurazione) nel progetto di hosting;
3. la correzione degli errori TypeScript ed ESLint, oppure la loro esclusione esplicita in
   `next.config.ts`;
4. un'autenticazione davanti a tutte le pagine e le API (vedi [Sicurezza e dati](#sicurezza-e-dati)).

## Componenti MetamIA

Framework: [metamia-component-framework-v1.0](https://github.com/MetamIA/metamia-component-framework-v1.0),
prodotto `arkimede`.

Copie standard, controllate byte per byte da `npm run standard:check` nel framework:

| Componente | Classe | File nel prodotto | Note |
|---|---|---|---|
| `util-cn` | standard | `src/lib/utils.ts` | Utility `cn()` |
| `global-error` | standard | `src/app/global-error.tsx` | Pagina di errore globale, uguale a LeanO |

Componenti nati in ARKimede (origine):

| Componente | Classe | File nel prodotto | Note |
|---|---|---|---|
| `be-next-fullstack` | hybrid | `src/app/api/applications/`, `capabilities/`, `technologies/`, `infrastructure/` | API route Next con accesso diretto al database; ripreso da LeanO |
| `detail-drawer` | hybrid | `src/components/architecture/detail-drawer.tsx`, `farm-detail-drawer.tsx`, `src/app/solution-architect/EditableTableCell.tsx` | Pannello di dettaglio e celle modificabili; ripreso da seraFINANCE |
| `ark-metamodel` | specifico | `src/db/`, `src/lib/db-schema.ts`, `drizzle/`, `drizzle.config.ts` | Metamodello: 11 tabelle Drizzle su libSQL |
| `ark-map` | specifico | `src/app/architecture/page.tsx`, `src/components/architecture/` | Mappa delle applicazioni, capability, tecnologie, infrastruttura |
| `ark-changelog` | specifico | `src/app/changelogs/`, `src/app/api/changelogs/`, `commit-changes/`, `snapshots/` | Changelog con snapshot |
| `ark-solution-architect` | specifico | `src/app/solution-architect/`, `src/app/api/solution-architect/` | Solution Architect |
| `ark-ea-chatbot` | specifico | `src/app/api/chat/route.ts` | Chatbot sull'architettura |
| `ark-logo-resolver` | specifico | `src/app/api/logo/`, `src/hooks/use-brand-logo.ts` | Risolutore dei loghi dei vendor |
| `excel-io` | specifico | `src/app/api/solution-architect/**/excel/`, `src/app/api/capabilities/excel/`, `extract_excel.js` | Import ed export Excel |
| `doc-upload-dialog` | specifico | `src/app/documents/page.tsx`, `src/components/document-parser-dialog.tsx` | Caricamento di documenti con conferma |

Componenti ripresi da altri prodotti:

| Componente | Classe | File nel prodotto | Note |
|---|---|---|---|
| `ui-shadcn-kit` | standard | `src/components/ui/`, `components.json` | 15 primitive shadcn identiche a LeanO; quelle mai usate sono state rimosse a dicembre 2026 |
| `ds-metamia-tokens` | standard | `src/app/globals.css` | Token di design MetamIA, sullo stesso schema |
| `orchids-tooling` | standard | `src/components/ErrorReporter.tsx`, `src/visual-edits/` | Strumenti dell'editor Orchids, come in LeanO |
| `home-hero` | hybrid | `src/app/page.tsx`, `src/components/NavWrapper.tsx`, `src/app/layout.tsx` | Home sullo schema di LeanO |
| `chat-interface` | hybrid | `src/app/chatbot/`, `src/components/HistorySidebar.tsx` | Chat sullo schema di LeanO; `HistorySidebar`, nato qui, è riusato da seraFINANCE |
| `doc-ingestion` | hybrid | `src/app/api/parse-document/` | Estrazione dai documenti sullo schema di LAWrance |
| `e2e-playwright` | hybrid | `src/app/chatbot/page.test.tsx`, `vitest.config.ts` | Unico test, oggi non eseguibile (vedi «Test e collaudo») |

Servizi esterni: Groq, Gemini, Turso, una funzione Supabase per le immagini
(`ext-groq`, `ext-gemini`, `ext-turso`, `ext-supabase`, `ext-image-gen`).

Per la scheda completa di un componente: `node tools/kb.mjs component <id>` nel framework.

## Sicurezza e dati

- **Nessuna autenticazione.** Tutte le pagine e tutte le API route sono aperte.
  `POST /api/reset-db`, in particolare, cancella capability, applicazioni, tecnologie, farm,
  macchine e impostazioni senza alcun controllo. Prima di qualunque pubblicazione servono un
  accesso protetto e la rimozione (o la protezione) di questa route.
- **Segreti nel repository.** Il file `.env` è tracciato in git dal commit `c376c65` e contiene
  le chiavi di Turso, Google Gemini, OpenAI, Anthropic e Groq. Le chiavi vanno considerate
  compromesse:
  1. ruotarle tutte presso i fornitori;
  2. togliere il file dal repository con `git rm --cached .env` e aggiungerlo a `.gitignore`;
  3. ripulire la storia di git (`git filter-repo`), perché toglierlo dal commit corrente non basta.
- **Indirizzi fissi nel codice.** `api/internal/generate-image` chiama la funzione edge di un
  progetto Supabase scritto nel codice: va portato in una variabile d'ambiente.
- **Dati trattati.** Il database contiene solo dati di architettura IT, nessun dato personale. I
  dati attuali sono di esempio (`src/db/seeds/`, `db_dump.sql`).
- **Dati verso i fornitori AI.** La chat invia l'intero contenuto del database a Groq o a Google.
  Con dati aziendali reali bisogna valutare i termini d'uso e la residenza dei dati dei fornitori.

## Limiti noti e decisioni

- **Build bloccata.** 63 errori TypeScript ed errori ESLint preesistenti impediscono
  `npm run build` con i controlli attivi. Il pacchetto Docker li aggira con
  `ARKIMEDE_BUILD_TOLLERANTE=1`, che non li corregge.
- **Pacchetto di installazione.** Nessun accesso protetto (come l'app): le porte sono aperte solo
  su `127.0.0.1`. Gli avviatori `.bat` non sono firmati e non sono stati provati su un PC Windows
  vero; la loro logica è quella degli `.sh`, provati.
- **Test.** Un solo test, non eseguibile finché non si aggiungono Vitest e le sue dipendenze.
- **Chat e dimensione dei dati.** L'Enterprise Architect mette l'intero database nel prompt: con
  inventari grandi supera il contesto del modello. Servirebbe un recupero mirato (RAG o strumenti
  SQL).
- **Route API senza chiamanti.** Alcune route non sono usate dal frontend. Prima di eliminarle va
  verificato nei log che nessun client esterno le usi (decisione aperta dalla sanatoria di
  dicembre 2026).
- **Design system.** Il tema Tailwind è quello del template Orchids, non ancora allineato alla
  palette MetamIA.
- **Fornitori AI.** Groq e Gemini sono stati scelti perché gratuiti; per l'uso aziendale vanno
  decisi fornitore e residenza dei dati.
