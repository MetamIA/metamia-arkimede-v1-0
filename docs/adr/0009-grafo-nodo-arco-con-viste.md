# 0009 · Grafo nodo/arco come viste sulle tabelle esistenti

**Contesto.** DB-05: per l'analisi d'impatto («se cambio questo server, che cosa si rompe?») serve un
grafo. Le relazioni oggi sono scritte come nomi separati da `;` in campi di testo (tecnologie di
un'applicazione, applicazioni di un'infrastruttura, tecnologie di una farm), e le capability per livelli.

**Decisione.** Il grafo è derivato, non copiato: la migrazione `005_grafo_metamodello` crea quattro viste
`security_invoker` (quindi soggette alla RLS dell'ADR 0008):
- `nodi`: un nodo per applicazione, tecnologia, infrastruttura, farm, macchina, capability, componente;
- `riferimenti`: i nomi letti dai campi separati da `;`;
- `archi`: i riferimenti risolti per nome (case-insensitive, spazi tolti) con il tipo di relazione
  (`usa`, `parte_di`, `ospita`, `in`, `supporta`, `interagisce`);
- `riferimenti_non_risolti`: i nomi che non trovano un elemento.

`services/grafo.py` attraversa `archi` con `WITH RECURSIVE` fino a 6 livelli, escludendo i cicli; per
`ospita` e `supporta` dipende il nodo d'arrivo. API `/api/grafo/*` e pagina `/impatto`.

**Alternative scartate.** Tabelle `nodi`/`archi` materializzate: andrebbero tenute allineate a ogni
modifica e allo storico con snapshot. Un database a grafo: un servizio in più per un volume di dati
che PostgreSQL attraversa in millisecondi.

**Conseguenze.** Nessuna modifica alle API esistenti né allo storico. La qualità del grafo dipende dai
nomi: 57 riferimenti non risolti nei dati di esempio, mostrati nella pagina perché si correggano.
Componente specifico `ark-grafo-impatto`.
