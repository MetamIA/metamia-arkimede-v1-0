// NRT del limite di richieste (SEC-11), a cricchetto rispetto alla baseline. È un progetto a parte («raffica»),
// che dipende da «applicazione» e quindi gira dopo tutte le altre prove: le richieste ravvicinate consumano il
// limite del client e, in parallelo, farebbero rispondere 429 alle prove delle API.
import { test } from "@playwright/test";
import { PIANO, URL_APP, cricchetto } from "./comune.mjs";
import { endpointGet } from "./endpoint.mjs";

const API = endpointGet().filter((e) => !/\{|<|\[/.test(e.percorso));
// il limite lo applica il backend: si prova un endpoint del backend (via BFF), non una route propria di Next
// come /api/auth/sessione, che non lo raggiunge
const PRIMA_API = PIANO.sicurezza?.api_campione || (API.find((e) => e.dove === "backend") || API[0])?.percorso;

test.describe("sicurezza applicativa", () => {
  if (!PRIMA_API) return;
  test("limite di richieste sulle API (SEC-11)", async ({ request }) => {
    const stati = [];
    const inizio = Date.now();
    for (let i = 0; i < (PIANO.sicurezza?.richieste_raffica || 60); i++) {
      stati.push((await request.get(URL_APP + PRIMA_API, { failOnStatusCode: false })).status());
      if (stati.at(-1) === 429) break;
    }
    const durata = Date.now() - inizio;
    // lascia l'app come l'ha trovata: una NRT lanciata subito dopo (o chi usa l'app) non deve trovare le API
    // bloccate. Si attende che il limite si riapra e poi quanto è durata la raffica: con una finestra mobile la
    // prima risposta libera un solo posto, gli altri si liberano man mano che le richieste della raffica escono.
    const attesa = (ms) => new Promise((ok) => setTimeout(ok, ms));
    for (let t = 0; stati.at(-1) === 429 && t < 90; t++) {
      await attesa(1000);
      if ((await request.get(URL_APP + PRIMA_API, { failOnStatusCode: false })).status() !== 429) {
        await attesa(durata + 1000);
        break;
      }
    }
    cricchetto("sicurezza", "rate limit", stati.includes(429), `nessun 429 su ${stati.length} richieste ravvicinate`);
  });
});
