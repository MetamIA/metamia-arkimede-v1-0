// Tester dell'utente agnostico MetamIA: reindirizza al simulatore le chiamate ai modelli fatte da un server Node.
//
// Per i server che non leggono l'indirizzo del modello dall'ambiente (es. AI SDK di Groq e Gemini):
//   SIMULATORE_LLM_URL=http://127.0.0.1:4010 NODE_OPTIONS="--import /percorso/motore/reindirizza-llm.mjs" npm start
// Solo per le prove: non cambia il codice del prodotto, sostituisce l'origine delle richieste in uscita.
const destinazione = (process.env.SIMULATORE_LLM_URL || "http://127.0.0.1:4010").replace(/\/$/, "");
const HOST = /^(api\.openai\.com|api\.groq\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.mistral\.ai|api\.deepseek\.com)$/;

const originale = globalThis.fetch;
if (originale && !originale.__reindirizzato) {
  const nuovo = function (risorsa, init) {
    try {
      const testo = typeof risorsa === "string" ? risorsa : risorsa instanceof URL ? risorsa.href : risorsa?.url;
      const u = testo && new URL(testo);
      if (u && HOST.test(u.hostname)) {
        const nuovaUrl = destinazione + u.pathname + u.search;
        if (typeof risorsa === "string" || risorsa instanceof URL) return originale.call(this, nuovaUrl, init);
        return originale.call(this, new Request(nuovaUrl, risorsa), init);
      }
    } catch { /* richiesta normale */ }
    return originale.call(this, risorsa, init);
  };
  nuovo.__reindirizzato = true;
  globalThis.fetch = nuovo;
}
