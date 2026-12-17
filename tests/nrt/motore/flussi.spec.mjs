// NRT di funzionalità e navigazione:
//  - ogni voce di navigazione (pagina iniziale, piano.navigazione_da o prima pagina concreta con menu) porta ancora alla sua pagina senza errori;
//  - i flussi chiave dichiarati in piano.json (passi: vai, clicca, scrivi, premi, attendi, url, nessun_errore) si completano.
import { test, expect } from "@playwright/test";
import { PIANO, URL_APP, baseline, leggiBaseline, AGGIORNA } from "./comune.mjs";
import { pagineConcrete, modelloPagina } from "./endpoint.mjs";

const INIZIO = PIANO.inizio || "/";

async function collegamentiInterni(page) {
  return page.evaluate(() => {
    const zone = document.querySelectorAll("nav a[href], aside a[href], header a[href], [role=navigation] a[href]");
    const lista = (zone.length ? [...zone] : [...document.querySelectorAll("a[href]")])
      .map((a) => a.getAttribute("href"))
      .filter((h) => h && h.startsWith("/") && !h.startsWith("//") && !h.startsWith("/api") && !/\.(pdf|xlsx|csv|png|jpg|docx)$/.test(h));
    return [...new Set(lista.map((h) => h.split("#")[0]))].sort();
  });
}

// Punti di partenza: la pagina iniziale, quelle indicate in piano.navigazione_da e, se la pagina iniziale non ha
// collegamenti (es. home con soli pulsanti), la prima pagina concreta in ordine di percorso che ne ha.
async function puntiDiPartenza(page, request) {
  const punti = [INIZIO, ...(PIANO.navigazione_da || [])];
  const visti = new Map();
  for (const p of punti) {
    await page.goto(URL_APP + p, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(1500);
    visti.set(p, await collegamentiInterni(page));
  }
  if (![...visti.values()].some((v) => v.length)) {
    for (const p of await pagineConcrete(request)) {
      if (visti.has(p)) continue;
      await page.goto(URL_APP + p, { waitUntil: "load", timeout: 60000 });
      await page.waitForTimeout(1500);
      const v = await collegamentiInterni(page);
      if (v.length) { visti.set(p, v); break; }
    }
  }
  return visti;
}

test.describe("navigazione", () => {
  test("voci di navigazione", async ({ page, request }) => {
    test.setTimeout(180000);
    const visti = await puntiDiPartenza(page, request);
    const voci = [];
    for (const [da, lista] of visti) for (const url of lista) voci.push({ da: modelloPagina(da), voce: modelloPagina(url), da_url: da, url });
    const chiave = (v) => `${v.da} -> ${v.voce}`;
    const uniche = [...new Map(voci.map((v) => [chiave(v), v])).values()].sort((a, b) => chiave(a).localeCompare(chiave(b)));
    const b = baseline("navigazione", "voci", { inizio: INIZIO, voci: uniche });
    if (b) {
      const ora = new Set(uniche.map(chiave));
      expect(b.voci.map(chiave).filter((k) => !ora.has(k)), "voci di navigazione sparite").toEqual([]);
    }
  });

  const registrate = leggiBaseline("navigazione", "voci");
  for (const v of AGGIORNA ? [] : registrate?.voci || []) {
    if (typeof v !== "object") continue;
    test(`navigazione ${v.da} -> ${v.voce}`, async ({ page }) => {
      const errori = [];
      page.on("pageerror", (e) => errori.push(e.message));
      await page.goto(URL_APP + v.da_url, { waitUntil: "load", timeout: 60000 });
      await page.waitForTimeout(800);
      const link = page.locator(`a[href="${v.url}"]`).filter({ visible: true }).first();
      expect(await link.count(), `collegamento a ${v.url} non più presente in ${v.da_url}`).toBeGreaterThan(0);
      await link.click();
      await page.waitForURL((u) => u.pathname === v.url.split("?")[0], { timeout: 20000 });
      await page.waitForLoadState("load");
      expect(modelloPagina(new URL(page.url()).pathname)).toBe(v.voce);
      expect(errori, "errori JavaScript durante la navigazione").toEqual([]);
      expect((await page.locator("body").innerText()).length).toBeGreaterThan(0);
    });
  }
});

test.describe("flussi chiave", () => {
  for (const f of PIANO.flussi || []) {
    test(f.nome, async ({ page }) => {
      test.setTimeout(f.timeout_ms || 120000);
      const errori = [];
      page.on("pageerror", (e) => errori.push(e.message));
      for (const passo of f.passi) {
        const [azione, arg, arg2] = Object.entries(passo)[0][0] === "scrivi" ? ["scrivi", ...passo.scrivi] : Object.entries(passo)[0];
        if (azione === "vai") await page.goto(URL_APP + arg, { waitUntil: "load", timeout: 60000 });
        else if (azione === "clicca") await page.getByRole(passo.ruolo || "button", { name: arg }).or(page.getByText(arg, { exact: false })).first().click();
        else if (azione === "scrivi") await page.getByLabel(arg).or(page.getByPlaceholder(arg)).first().fill(arg2);
        else if (azione === "premi") await page.keyboard.press(arg);
        else if (azione === "attendi") await expect(page.getByText(arg, { exact: false }).first()).toBeVisible({ timeout: passo.timeout_ms || 30000 });
        else if (azione === "url") await expect(page).toHaveURL(new RegExp(arg));
        else if (azione === "nessun_errore") expect(errori).toEqual([]);
        else throw new Error(`Passo sconosciuto: ${azione}`);
      }
      expect(errori, "errori JavaScript durante il flusso").toEqual([]);
    });
  }
});
