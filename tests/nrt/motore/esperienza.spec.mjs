// NRT di esperienza: ogni pagina si apre ancora senza errori, con lo stesso titolo, le stesse intestazioni
// e gli stessi controlli, in tempi comparabili e con un aspetto entro la soglia di differenza.
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { CARTELLA, PIANO, URL_APP, baseline, cricchetto, riempi, parametrico, slug } from "./comune.mjs";
import { risolviParametri } from "./endpoint.mjs";

const STRUTTURA = JSON.parse(fs.readFileSync(path.join(CARTELLA, "baseline/struttura.json"), "utf8"));
const norm = (s) => s.replace(/\s+/g, " ").replace(/\d+([.,]\d+)?/g, "#").trim();

test.describe("esperienza", () => {
  for (const p of STRUTTURA.pagine) {
    test(`pagina ${p.percorso}`, async ({ page, request }) => {
      let percorso = p.percorso;
      if (parametrico(percorso)) {
        const madre = PIANO.pagine?.[p.percorso.split("/[")[0]];
        const valori = madre ? await risolviParametri(request, URL_APP, madre.api + percorso.slice(percorso.indexOf("/["))) : undefined;
        if (!valori) { test.skip(true, "pagina con parametri: indica in piano.pagine la lista API da cui prenderli"); return; }
        percorso = riempi(percorso, valori);
      }
      const errori = [];
      const console_ = [];
      page.on("pageerror", (e) => errori.push(String(e.message).slice(0, 200)));
      page.on("console", (m) => { if (m.type() === "error") console_.push(m.text().slice(0, 200)); });
      const t0 = Date.now();
      const r = await page.goto(URL_APP + percorso, { waitUntil: "load", timeout: 60000 });
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(PIANO.esperienza?.attesa_ms ?? 1000);
      const durata = Date.now() - t0;
      const dati = await page.evaluate(() => ({
        titolo: document.title,
        intestazioni: [...document.querySelectorAll("h1, h2")].map((h) => h.textContent || "").filter(Boolean).slice(0, 30),
        pulsanti: document.querySelectorAll("button, [role=button]").length,
        collegamenti: document.querySelectorAll("a[href]").length,
        campi: document.querySelectorAll("input, textarea, select, [contenteditable=true]").length,
        immagini_senza_alt: [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).length,
        campi_senza_etichetta: [...document.querySelectorAll("input:not([type=hidden]), textarea, select")].filter((c) =>
          !c.getAttribute("aria-label") && !c.getAttribute("aria-labelledby") && !c.getAttribute("placeholder") && !(c.id && document.querySelector(`label[for="${c.id}"]`)) && !c.closest("label")).length,
        testo: (document.body?.innerText || "").length,
      }));
      const attuale = { url: percorso, stato: r?.status() ?? 0, titolo: dati.titolo, intestazioni: dati.intestazioni.map(norm), pulsanti: dati.pulsanti,
        collegamenti: dati.collegamenti, campi: dati.campi, errori_js: errori.length, errori_console: console_.length, durata_ms: durata };
      const b = baseline("pagine", p.percorso, attuale);
      cricchetto("accessibilita", `${p.percorso} immagini con alt`, dati.immagini_senza_alt === 0, `${dati.immagini_senza_alt} immagini senza alt`);
      cricchetto("accessibilita", `${p.percorso} campi con etichetta`, dati.campi_senza_etichetta === 0, `${dati.campi_senza_etichetta} campi senza etichetta`);
      if (b) {
        expect.soft(attuale.stato, "stato HTTP della pagina").toBeLessThan(400);
        expect.soft(errori, "nuovi errori JavaScript non gestiti").toHaveLength(Math.min(errori.length, b.errori_js));
        expect.soft(console_.length, `più errori in console della baseline (${b.errori_console}): ${console_.slice(0, 3).join(" | ")}`).toBeLessThanOrEqual(b.errori_console);
        expect.soft(attuale.titolo, "titolo della pagina").toBe(b.titolo);
        const sparite = b.intestazioni.filter((h) => !attuale.intestazioni.includes(h));
        expect.soft(sparite, "intestazioni sparite").toEqual([]);
        for (const k of ["pulsanti", "collegamenti", "campi"]) {
          expect.soft(attuale[k], `${k}: erano ${b[k]}`).toBeGreaterThanOrEqual(Math.floor(b[k] * (PIANO.esperienza?.tolleranza_controlli ?? 0.8)));
        }
        expect.soft(dati.testo, "pagina vuota").toBeGreaterThan(0);
        expect.soft(durata, `caricamento molto più lento della baseline (${b.durata_ms} ms)`).toBeLessThanOrEqual(Math.max(b.durata_ms * 3, b.durata_ms + 5000));
      }
      if (!(PIANO.esperienza?.schermate_escluse || []).includes(p.percorso)) {
        await expect.soft(page).toHaveScreenshot(`${slug(p.percorso)}.png`, {
          maxDiffPixelRatio: PIANO.esperienza?.soglia_schermata ?? 0.05,
          animations: "disabled",
          mask: (PIANO.esperienza?.maschere || []).map((s) => page.locator(s)),
          timeout: 15000,
        });
      }
    });
  }
});
