# NRT — non regressione a ogni refresh tecnologico

Motore standard del framework MetamIA (`standard/nrt`, copiato qui da `node tools/nrt.mjs distribuisci`).
Prima di aggiornare una tecnologia si registra la **baseline** sulla versione buona; dopo l'aggiornamento le NRT
verificano che struttura, funzionalità, esperienza e sicurezza non siano peggiorate.

| Area | File | Cosa verifica | Serve l'app avviata |
|---|---|---|---|
| Struttura | `struttura.spec.mjs` | ogni pagina, route, endpoint, tabella, componente e avviatore della baseline esiste ancora | no |
| Sicurezza statica | `sicurezza-statica.spec.mjs` | nessun .env o segreto tracciato, lockfile e versioni fissate, container non root, porte locali, CORS, debug, CSP, JWT, rate limit, CI di sicurezza | no |
| Funzionalità (API) | `api.spec.mjs` | ogni GET risponde con lo stesso stato e lo stesso contratto JSON (nessun campo perso), senza tracce d'errore, in tempi comparabili | sì |
| Esperienza | `esperienza.spec.mjs` | ogni pagina si apre senza nuovi errori, stesso titolo e intestazioni, stessi controlli, tempi, schermata entro soglia, accessibilità minima | sì |
| Navigazione e flussi | `flussi.spec.mjs` | ogni voce di navigazione porta alla sua pagina; i flussi chiave di `piano.json` si completano | sì |
| Sicurezza applicativa | `sicurezza.spec.mjs` | intestazioni HTTP, file sensibili non serviti, segreti nel JavaScript, 404 puliti, CORS, input ostili, autenticazione | sì |
| Limite di richieste | `raffica.spec.mjs` | una raffica di richieste ravvicinate riceve 429; gira per ultima (progetto `raffica`), perché consuma il limite e falserebbe le altre prove | sì |

I controlli di sicurezza e accessibilità sono **a cricchetto**: ciò che passava nella baseline deve continuare a passare;
ciò che non passava è un *obiettivo aperto* (annotato nel report, non blocca) finché non viene raggiunto e la baseline aggiornata.

## Uso

```bash
cd tests/nrt && npm install && npx playwright install chromium     # una volta
node tests/nrt/motore/esegui.mjs --statico --aggiorna-baseline       # baseline statica (senza avviare l'app)
node tests/nrt/motore/esegui.mjs --aggiorna-baseline                 # baseline completa, con l'app avviata su piano.url
# … aggiornamento delle tecnologie …
node tests/nrt/motore/esegui.mjs                                     # NRT: devono passare tutte
```

Report: `tests/nrt/esiti/report/index.html` (Playwright) e `esiti/ultimo.json`.
`piano.json` contiene solo ciò che è proprio del prodotto: indirizzi, parametri delle pagine, esclusioni, maschere delle
schermate e flussi chiave. `accesso.pagina_dati` indica una pagina che chiama le API all'apertura, per la prova della
sessione revocata, se quella iniziale è statica. Il motore non si modifica nel prodotto: si migliora in `standard/nrt` e si ridistribuisce.
