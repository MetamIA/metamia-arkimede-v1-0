// NRT funzionali delle API: ogni endpoint GET della baseline risponde ancora con lo stesso stato
// e con un contratto JSON che non ha perso campi né cambiato tipi. Richiede l'applicazione avviata.
import { test, expect } from "@playwright/test";
import { PIANO, baseline, forma, differenzeForma, intestazioni, riempi, parametrico, TRACCIA_ERRORE } from "./comune.mjs";
import { endpointGet, risolviParametri, TIMEOUT } from "./endpoint.mjs";

test.describe("api", () => {
  for (const e of endpointGet()) {
    test(`GET ${e.percorso}`, async ({ request }) => {
      let percorso = e.percorso;
      if (parametrico(percorso)) {
        const valori = await risolviParametri(request, e.base, percorso);
        if (!valori) {
          const b0 = baseline("api", e.percorso, { saltato: "parametri non risolvibili" });
          if (b0 && !b0.saltato) throw new Error("Nella baseline i parametri si risolvevano, ora no: la lista madre è vuota o cambiata");
          test.skip(true, "parametri non risolvibili dai dati di esempio (aggiungili in piano.parametri)");
          return;
        }
        percorso = riempi(percorso, valori);
      }
      const t0 = Date.now();
      const r = await request.get(e.base + percorso, { headers: intestazioni(e.base), timeout: TIMEOUT, failOnStatusCode: false }).catch((err) => ({ errore: String(err) }));
      const durata = Date.now() - t0;
      if (r.errore) {
        const b = baseline("api", e.percorso, { url: percorso, stato: "errore", errore: r.errore.slice(0, 200) });
        if (b && b.stato !== "errore") throw new Error(`Non risponde più: ${r.errore}`);
        return;
      }
      const tipo = (r.headers()["content-type"] || "").split(";")[0];
      const corpo = await r.text();
      let json;
      if (tipo.includes("json")) { try { json = JSON.parse(corpo); } catch { /* corpo non JSON */ } }
      const attuale = { url: percorso, stato: r.status(), tipo, forma: json === undefined ? undefined : forma(json), durata_ms: durata };
      const b = baseline("api", e.percorso, attuale);
      expect(TRACCIA_ERRORE.test(corpo), "la risposta espone una traccia d'errore interna").toBe(false);
      if (!b) return;
      if (b.stato === "errore") { test.info().annotations.push({ type: "nota", description: "nella baseline non rispondeva" }); return; }
      if (b.stato >= 500) test.info().annotations.push({ type: "difetto noto", description: `nella baseline rispondeva ${b.stato}` });
      expect(attuale.stato, `stato HTTP cambiato (baseline ${b.stato} su ${b.url})`).toBe(b.stato);
      if (b.forma !== undefined) {
        expect(attuale.forma, "la risposta non è più JSON").not.toBeUndefined();
        expect(differenzeForma(b.forma, attuale.forma), "contratto JSON cambiato").toEqual([]);
      }
      const limite = Math.max(b.durata_ms * (PIANO.api?.fattore_lentezza || 5), b.durata_ms + 3000);
      expect(durata, `risposta molto più lenta della baseline (${b.durata_ms} ms)`).toBeLessThanOrEqual(limite);
    });
  }
});
