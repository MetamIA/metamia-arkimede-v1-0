# 0001 · Backend FastAPI con contratto di parità

**Contesto.** ARKimede era un'unica app Next.js 15: 20 API route con Drizzle su libSQL. Il target del
framework MetamIA (piano del 16 dicembre 2026) prevede un backend Python separato, come negli altri
prodotti, con sicurezza, tracce AI e test. Il frontend non doveva cambiare comportamento.

**Decisione.** Nuovo backend FastAPI (`backend/`) con gli stessi percorsi `/api/...`, gli stessi corpi
JSON (chiavi in camelCase come Drizzle), gli stessi messaggi e codici di errore. Le differenze fra
JavaScript e Python (numeri, date ISO con millisecondi, `JSON.stringify`, ordinamento del testo, errori
di `undefined`) le assorbe uno strato dedicato (`app/js.py`, `app/comune.py`). Il contratto
`tests/parita/` registra 109 chiamate sull'originale e le ripete sul nuovo backend.

**Conseguenze.** 109/109 chiamate identiche, sia sul backend sia passando dal BFF. Il frontend parla
solo con il BFF e non sa che il backend è cambiato. Lo strato di parità è codice in più da mantenere:
quando il frontend non dipenderà più da quei dettagli si potrà semplificare. Le poche differenze
volute sono elencate nell'ADR 0006.
