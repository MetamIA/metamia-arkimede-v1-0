# ARKimede · sicurezza

Aggiornata il 17 dicembre 2026.

## Controlli in esecuzione

| Rischio | Controllo | Dove |
|---|---|---|
| Accesso non autorizzato | Login con Supabase Auth; JWT RS256 verificato con le chiavi pubbliche dell'IdP (solo RS/ES/PS, `exp` e `sub` obbligatori, emittente e destinatario); senza sessione le pagine rimandano a `/login` | `backend/app/sicurezza/auth.py`, `frontend/src/proxy.ts` |
| Furto della sessione | Token solo in cookie `httpOnly` SameSite=Lax (Secure in https), mai nel JavaScript del browser; rinnovo dal BFF; l'uscita revoca la sessione | `frontend/src/lib/sessione.ts`, `src/app/api/auth/` |
| CSRF | Il BFF rifiuta con 403 le richieste che modificano dati se `Origin` non è quella dell'app | `src/app/api/[...path]/route.ts`, `api/auth/accesso` |
| Dati di altre organizzazioni | Row-Level Security: il backend usa il ruolo `arkimede_app`, non proprietario delle tabelle; l'organizzazione dell'utente (dal token) è dichiarata in ogni transazione; policy in lettura e scrittura su 11 tabelle; le viste del grafo sono `security_invoker` e quindi soggette alle stesse policy | `sicurezza/rls.py`, migrazioni `004_accesso_rls` e `005_grafo_metamodello` |
| Credenziali dell'avvio | La chiave privata dell'IdP e la password del primo utente si generano alla prima preparazione nel volume `chiavi` (permessi 600), non nel repository; la password non compare nei log | `sicurezza/iniziale.py`, `docker-compose.yml` |
| Grafo d'impatto | Profondità limitata a 6 livelli, cicli esclusi dal percorso, parametri validati (422) | `services/grafo.py`, `routers/grafo.py` |
| Abuso e costi | Limite predefinito per endpoint e client (`LIMITE_API`, 50 richieste in 10 s) e limite più stretto sugli assistenti AI (`LIMITE_AGENTI`, 10 al minuto); tetto di spesa mensile del modello | `sicurezza/limiti.py`, `ai/llm.py` |
| Prompt injection | Guardrail prima di chat e Solution Architect: regole deterministiche, poi un classificatore piccolo se il fornitore è attivo. La chat accetta solo i ruoli `user` e `assistant` (un messaggio `system` dal browser non passa); i documenti caricati sono racchiusi in `<document>` e dichiarati dati | `ai/guardrail.py`, `routers/assistenti.py`, `ai/prompt/` |
| Modifiche AI fuori controllo | Le modifiche estratte dai documenti si validano (tipo, azione, campi) e quelle con confidenza sotto il 40% si scartano; nulla si applica senza approvazione, e ogni commit salva prima uno snapshot | `routers/assistenti.py`, `routers/storico.py` |
| File ostili | Limiti di dimensione: 5 MB per i documenti, 10 MB per gli Excel (413 oltre il limite); gli Excel si leggono con openpyxl e xlrd, senza macro | `routers/assistenti.py`, `routers/excel.py` |
| Ripudio | Registro di audit di ogni scrittura su `/api/` (utente, metodo, percorso, esito); il database rifiuta UPDATE, DELETE e TRUNCATE sulla tabella | `sicurezza/audit.py`, migrazione `002_sicurezza_ai` |
| Tracciabilità dell'AI | Ogni chiamata al modello registra funzione, modello, token, costo, durata ed esito in `tracce_ai` | `ai/llm.py` |
| XSS, clickjacking, sniffing | Pagine: CSP con nonce per richiesta (`script-src 'nonce-…' 'strict-dynamic'`; `<style>` solo con nonce o con l'hash esatto dei tre fogli iniettati da sonner, react-zoom-pan-pinch e Radix ScrollArea; `style-src-attr` per gli attributi di React), `frame-ancestors 'none'`, nosniff, Referrer-Policy, Permissions-Policy, HSTS; API: CSP `default-src 'none'` | `frontend/src/proxy.ts`, `next.config.ts`, `sicurezza/intestazioni.py` |
| Immagini da terzi | `next/image` e la CSP accettano solo i quattro host dei loghi, solo in https (prima: qualsiasi host, anche http) | `frontend/next.config.ts`, `src/proxy.ts` |
| Fuga di errori | Tolta la strumentazione dell'editor Orchids che mandava messaggi e stack degli errori a qualunque finestra madre (`postMessage(…, "*")`) | `frontend/src/components/ErrorReporter.tsx` |
| Esposizione del backend | Il backend non pubblica porte: si raggiunge solo dal BFF del frontend; CORS con origini esplicite | `docker-compose.yml`, `app/main.py` |
| Dati verso terzi | Font serviti dall'app (nessuna richiesta a Google dal browser); il modello riceve dati del metamodello solo se è configurata la chiave | `frontend/src/app/font.ts` |
| Container | Utenti non root (uid 10001 nel backend, `node` nel frontend); aggiornamenti di sicurezza del sistema base alla build; pip e npm tolti dalle immagini finali | `backend/Dockerfile`, `frontend/Dockerfile` |
| Segreti | Solo in `backend/.env` (ignorato da git); nel repository solo `.env.example` con i nomi | `.gitignore`, `.gitleaks.toml` |

## Modalità di autenticazione

`GET /health/sicurezza` dice in quale modalità gira il backend.

- **jwt** (con Docker, predefinita): Supabase Auth nel compose, login su `/login`, ogni richiesta a
  `/api/` vuole un JWT RS256 valido, che il BFF aggiunge dalla sessione nei cookie. Il backend si
  collega al database con il ruolo applicativo, soggetto alla RLS.
- **locale** (`AUTH_JWKS_URL` vuota, solo sviluppo fuori da Docker): nessun login, un unico utente
  «locale» dell'organizzazione `metamia`. **Non** va usata se l'app è raggiungibile da altri PC.

Per usare un IdP gestito (un progetto Supabase o un altro provider con JWKS) si cambiano `AUTH_JWKS_URL`,
`AUTH_ISSUER`, `AUTH_AUDIENCE` nel backend e `AUTH_URL` nel frontend; l'organizzazione dell'utente arriva
da `app_metadata.organizzazione` del token.

Restano da fare i ruoli (per esempio chi approva le modifiche del changelog) e la gestione degli utenti
da interfaccia. La NRT ha bloccato in baseline le 13 API che prima rispondevano senza credenziali e
ora rispondono 401.

## Scansioni del 17 dicembre 2026

| Strumento | Ambito | Esito |
|---|---|---|
| Gitleaks 8.30.1 | cartella di lavoro | solo file ignorati da git: `backend/.env` (chiave di sviluppo) e cache di build `.next` |
| Gitleaks 8.30.1 | storia git (6 commit) | **5 segreti nel commit `c376c65`** (file `.env` di Orchids: chiavi OpenAI, Anthropic, Google, un JWT e una chiave generica), già segnalati nel README. Vanno revocati e la storia ripulita; finché restano, il job `segreti` della CI fallisce |
| OSV-Scanner 2.7.1 | `frontend/package-lock.json` (587 pacchetti), `requirements*.txt`, le 65 dipendenze Python effettive dell'immagine | nessuna vulnerabilità aperta; un'eccezione motivata in `osv-scanner.toml` (glob 7 dentro exceljs, non raggiungibile, scade il 31 marzo 2027) |
| Semgrep 1.189.0 | regole MetamIA + `p/python` + `p/typescript` | 0 risultati, dopo aver tolto il `postMessage` con origine `*` |
| Trivy 0.77.0 | immagini `arkimede-backend` e `arkimede-frontend`, HIGH e CRITICAL con correzione disponibile | 0, dopo aver portato unzipper (0.12.5) e uuid (11.1.1) di exceljs a versioni corrette con gli `overrides` di npm |
| ZAP 2.17.1 baseline | http://127.0.0.1:3001 | 0 FAIL, 0 avvisi, 62 controlli superati |

Le stesse scansioni girano in `.github/workflows/sicurezza.yml` a ogni push e ogni lunedì.

## Dati

- I dati di esempio sono di fantasia; il database contiene solo dati di architettura IT, nessun
  dato personale oltre ai nomi degli owner delle applicazioni.
- Con la chiave configurata, la chat invia al fornitore AI un riassunto dell'intero metamodello e il
  parser il testo dei documenti caricati: con dati aziendali reali serve un accordo sul trattamento
  dei dati con il fornitore.
- Database locale con utente e password `arkimede`: solo sviluppo, porta aperta solo su `127.0.0.1`.
