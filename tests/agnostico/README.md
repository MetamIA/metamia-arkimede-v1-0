# Prova dell'utente agnostico

Un professionista del settore che **non conosce il prodotto** lo usa su casi di lavoro realistici, come farebbe davvero,
e alla fine vota da 1 a 10 ogni funzionalità, con il motivo. La persona è interpretata da un modello linguistico che
vede solo lo schermo (testo e comandi della pagina) e agisce con clic, scrittura e caricamento di file: non legge il
codice né la documentazione. Ripetendo la prova dopo ogni rilascio si vede se il voto del prodotto sale o scende.

Il motore (`motore/`) è un componente standard del framework MetamIA ed è identico in tutti i prodotti: si modifica
solo nel framework (`standard/tester/`) e si ricopia. Il resto della cartella è specifico del prodotto.

| File | Contenuto |
|---|---|
| `prodotto.json` | persona, presentazione del prodotto, accesso, catalogo delle funzionalità divise in sezioni (con cosa giudicare) |
| `casi.json` | casi d'uso realistici: contesto, obiettivo, documenti, funzionalità che mettono alla prova |
| `documenti/` | file che la persona può caricare (atti, estratti, export, verbali) |
| `esiti/<data>/report.md` | report di una prova: quadro dei voti, giudizio, casi con diario dei passi, difetti, errori tecnici |
| `storico.json` | voti di ogni prova (complessivo, per sezione, per funzionalità) per il confronto nel tempo |
| `motore/` | motore standard (non modificare qui) |

## Come si lancia

1. Avvia il prodotto (avviatore a doppio clic, Docker o `npm run dev`) e controlla l'indirizzo in `prodotto.json` (`url`).
   **Parti da dati puliti**: la persona crea pratiche, override, issue e conversazioni, e una seconda prova sugli stessi
   dati vedrebbe quelli della prima (con Docker: `docker compose down -v` e di nuovo `up`, che ricarica i dati di
   esempio). Due prove sono confrontabili solo se partono dagli stessi dati.
2. Installa una volta il browser di prova:

   ```bash
   cd tests/agnostico && npm install && npx playwright install chromium
   ```

3. Lancia la prova:

   ```bash
   npm run prova -- --cervello claude-cli --modello sonnet
   ```

Opzioni utili:

| Opzione | Effetto |
|---|---|
| `--cervello claude-cli` | usa Claude Code già installato e collegato (predefinito); `anthropic` usa `ANTHROPIC_API_KEY`; `openai` qualunque endpoint compatibile (`OPENAI_API_KEY`, `OPENAI_BASE_URL`); `copione` non usa modelli (collaudo del motore) |
| `--modello sonnet` | modello della persona; per confrontare due prove usa sempre lo stesso |
| `--casi id1,id2` | solo alcuni casi (prova parziale, segnata come tale nel report) |
| `--llm-simulato http://127.0.0.1:4010` | i modelli del prodotto sono simulati da Claude (vedi «Modelli AI simulati»); il report riporta chiamate e costo e confronta la prova con l'ultima fatta nello stesso modo |
| `--senza llm,web` | capacità che mancano nell'ambiente di prova (per esempio la chiave del modello del prodotto): le funzionalità che le richiedono risultano «n.v. (ambiente)» e non entrano nelle medie |
| `--url http://…` | indirizzo del prodotto, se diverso da `prodotto.json` |
| `--visibile` | mostra il browser mentre la persona lavora |
| `--verifica` | controlla solo il pacchetto: ogni funzionalità provata da almeno un caso, documenti presenti |

## Modelli AI simulati

Se nell'ambiente di prova manca il credito per il modello del prodotto (OpenAI, Anthropic, Groq, Gemini), chat e
pipeline AI si provano lo stesso con il **simulatore**: un servizio locale con le stesse API dei fornitori (chat e
Responses di OpenAI con strumenti, JSON e streaming; messages di Anthropic; generateContent di Gemini; embedding
deterministici) che gira ogni richiesta a Claude. Claude riceve istruzioni, strumenti e formato chiesti dal prodotto e
risponde come il modello configurato; il prodotto esegue i suoi strumenti sui suoi dati come in produzione.

1. Avvia il simulatore (resta acceso durante la prova):

   ```bash
   node tests/agnostico/motore/simulatore-llm.mjs --porta 4010 --registro tests/agnostico/esiti/simulatore.jsonl
   ```

   Modello di Claude: haiku per i modelli «piccoli» chiesti dal prodotto (mini, nano, flash, llama…), sonnet per gli
   altri; `--modello sonnet` lo fissa per tutte le chiamate.
2. Avvia il prodotto puntato al simulatore con il file di questa cartella: `llm-simulato.compose.yml` (prodotti in
   Docker: `docker compose -f docker-compose.yml -f tests/agnostico/llm-simulato.compose.yml up -d`) oppure
   `llm-simulato.env` (prodotti Node avviati sul PC). Il codice del prodotto non cambia: cambiano solo indirizzo e
   chiave del fornitore.
3. Lancia la prova con `--llm-simulato http://127.0.0.1:4010`.

I voti delle funzioni AI così misurano prompt, strumenti, dati e interfaccia del prodotto con un modello capace, non
la qualità del modello scelto per la produzione: per quella serve una prova con la chiave vera.

## Come si legge il report

- **Voto complessivo**: media delle sezioni; **sezione**: media delle sue funzionalità; **funzionalità**: media dei casi che l'hanno
  provata. Le medie le calcola il codice, il modello dà solo i voti dei singoli casi.
- **Δ**: differenza con la prova precedente fatta con lo stesso cervello. Una differenza di almeno 1 punto su una funzionalità
  è significativa; sotto il punto può essere variabilità del modello.
- **Difetti trovati** e **Errori tecnici registrati dal browser** sono il punto di partenza per le correzioni.
- **Prova non valida**: se il modello della persona smette di rispondere (limite d'uso, rete, chiave), i casi colpiti
  risultano «interrotto», dopo due di fila gli altri vengono saltati e la prova non entra nello storico: va ripetuta.

## Come si aggiunge un caso o una funzionalità

Aggiungi la funzionalità a una sezione di `prodotto.json` (con `valuta`: cosa deve giudicare la persona) e almeno un caso in
`casi.json` che la metta alla prova, poi `npm run verifica`. Testi dei casi: un lavoro vero, con dati concreti, scritto come lo
scriverebbe un collega; non nominare pulsanti o pagine, la persona deve trovarli da sola. `{{esecuzione}}` diventa un codice
della prova, utile per dare nomi unici ai dati creati.
