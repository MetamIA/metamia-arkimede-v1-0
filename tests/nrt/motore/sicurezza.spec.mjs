// NRT di sicurezza sull'applicazione avviata, a cricchetto rispetto alla baseline:
// intestazioni HTTP, file sensibili non serviti, segreti nel JavaScript inviato al browser, CORS,
// input ostili senza errori 500 né tracce interne, autenticazione delle API. Il limite di richieste è in
// raffica.spec.mjs: gira per ultimo, perché la raffica consuma il limite e falserebbe le altre prove.
import { test } from "@playwright/test";
import { PIANO, URL_APP, cricchetto, intestazioni as conToken, SEGRETI, TRACCIA_ERRORE } from "./comune.mjs";
import { endpointGet } from "./endpoint.mjs";

// i contesti nuovi dentro Playwright Test ereditano le opzioni del progetto, sessione compresa: va azzerata
const SENZA_SESSIONE = { storageState: { cookies: [], origins: [] } };
const API = endpointGet().filter((e) => !/\{|<|\[/.test(e.percorso));
const PRIMA_API = PIANO.sicurezza?.api_campione || API[0]?.percorso;
const OSTILI = "q=%27%20OR%201%3D1--&id=..%2F..%2F..%2Fetc%2Fpasswd&x=%3Cscript%3Ealert(1)%3C%2Fscript%3E&n=-1&limit=999999999";

test.describe("sicurezza applicativa", () => {
  test.describe.configure({ mode: "serial" });

  let intestazioni = {};
  test.beforeAll(async ({ request }) => {
    const r = await request.get(URL_APP + (PIANO.inizio || "/"), { failOnStatusCode: false });
    intestazioni = r.headers();
  });

  const H = [
    ["Content-Security-Policy", (h) => !!h["content-security-policy"]],
    ["X-Content-Type-Options nosniff", (h) => (h["x-content-type-options"] || "").includes("nosniff")],
    ["protezione da clickjacking", (h) => !!h["x-frame-options"] || /frame-ancestors/.test(h["content-security-policy"] || "")],
    ["Referrer-Policy", (h) => !!h["referrer-policy"]],
    ["nessun X-Powered-By", (h) => !h["x-powered-by"]],
    ["Permissions-Policy", (h) => !!h["permissions-policy"]],
  ];
  for (const [nome, ok] of H) {
    test(`intestazione: ${nome}`, () => {
      cricchetto("sicurezza", `intestazione ${nome}`, ok(intestazioni), JSON.stringify(Object.fromEntries(Object.entries(intestazioni).filter(([k]) => /security|frame|referrer|powered|permissions|content-type-options/.test(k)))));
    });
  }

  const SENSIBILI = [
    ["/.env", /^[A-Z_]+=.+/m], ["/.env.local", /^[A-Z_]+=.+/m], ["/backend/.env", /^[A-Z_]+=.+/m], ["/BackendV4/.env", /^[A-Z_]+=.+/m],
    ["/.git/config", /\[core\]/], ["/docker-compose.yml", /services:/], ["/package.json", /"dependencies"/], ["/next.config.ts", /nextConfig|export default/],
    ["/requirements.txt", /==|>=/],
  ];
  for (const [p, rx] of SENSIBILI) {
    test(`file sensibile non servito: ${p}`, async ({ request }) => {
      const r = await request.get(URL_APP + p, { failOnStatusCode: false, maxRedirects: 0 });
      const esposto = r.status() === 200 && rx.test(await r.text());
      cricchetto("sicurezza", `file ${p}`, !esposto, `HTTP ${r.status()}`);
    });
  }

  test("nessun segreto nel JavaScript inviato al browser", async ({ page, request }) => {
    const script = new Set();
    page.on("response", (r) => { if (/\.m?js(\?|$)/.test(r.url())) script.add(r.url()); });
    for (const p of [PIANO.inizio || "/", ...(PIANO.sicurezza?.pagine_extra || [])]) {
      await page.goto(URL_APP + p, { waitUntil: "load", timeout: 60000 });
    }
    await page.waitForTimeout(1500);
    const trovati = [];
    for (const u of script) {
      const t = await (await request.get(u, { failOnStatusCode: false })).text();
      for (const [nome, rx] of SEGRETI) if (rx.test(t)) trovati.push(`${nome} in ${u.replace(URL_APP, "")}`);
    }
    cricchetto("sicurezza", "segreti nel bundle", trovati.length === 0, trovati.join("; "));
  });

  test("percorso inesistente: 404 senza tracce interne", async ({ request }) => {
    const r = await request.get(URL_APP + "/api/__nrt_inesistente__", { failOnStatusCode: false });
    const t = await r.text();
    cricchetto("sicurezza", "404 pulito", r.status() === 404 && !TRACCIA_ERRORE.test(t), `HTTP ${r.status()}`);
  });

  if (PRIMA_API) {
    test("CORS: origine estranea non autorizzata", async ({ request }) => {
      const r = await request.get(URL_APP + PRIMA_API, { headers: { Origin: "https://sito-estraneo.example" }, failOnStatusCode: false });
      const acao = r.headers()["access-control-allow-origin"];
      cricchetto("sicurezza", "CORS origine estranea", !acao || (acao !== "*" && acao !== "https://sito-estraneo.example"), `Access-Control-Allow-Origin: ${acao}`);
    });
  }

  for (const e of API) {
    test(`input ostili su GET ${e.percorso}`, async ({ request }) => {
      const r = await request.get(`${e.base}${e.percorso}${e.percorso.includes("?") ? "&" : "?"}${OSTILI}`, { headers: conToken(e.base), failOnStatusCode: false, timeout: 30000 }).catch(() => null);
      if (!r) { cricchetto("sicurezza", `ostili ${e.percorso}`, false, "nessuna risposta"); return; }
      const t = await r.text();
      cricchetto("sicurezza", `ostili ${e.percorso}`, r.status() < 500 && !TRACCIA_ERRORE.test(t) && !t.includes("<script>alert(1)</script>"),
        `HTTP ${r.status()}${TRACCIA_ERRORE.test(t) ? ", traccia d'errore esposta" : ""}`);
    });
    test(`autenticazione richiesta: GET ${e.percorso}`, async ({ playwright }) => {
      if ((PIANO.sicurezza?.api_pubbliche || []).some((x) => new RegExp(x).test(e.percorso))) {
        test.info().annotations.push({ type: "nota", description: "API pubblica per scelta (piano.sicurezza.api_pubbliche)" });
        return;
      }
      // contesto nuovo: nessun cookie né token della sessione NRT
      const anonimo = await playwright.request.newContext(SENZA_SESSIONE);
      const r = await anonimo.get(e.base + e.percorso, { failOnStatusCode: false, timeout: 30000 }).catch(() => null);
      cricchetto("sicurezza", `autenticazione ${e.percorso}`, !!r && [401, 403].includes(r.status()), `senza credenziali risponde ${r?.status()}`);
      await anonimo.dispose();
    });
  }

  // prove sull'accesso, solo per i prodotti con login (piano.accesso)
  if (PIANO.accesso) {
    const A = PIANO.accesso;
    test("accesso: le pagine senza sessione portano al login", async ({ browser }) => {
      const ctx = await browser.newContext(SENZA_SESSIONE);
      const p = await ctx.newPage();
      await p.goto(URL_APP + (PIANO.inizio || "/"), { waitUntil: "load", timeout: 60000 });
      const ok = new URL(p.url()).pathname === (A.pagina || "/login");
      cricchetto("sicurezza", "accesso: pagine protette", ok, `senza sessione si apre ${p.url()}`);
      await ctx.close();
    });
    test("accesso: sessione revocata, si torna al login", async ({ browser }) => {
      // cookie di rinnovo che il servizio di accesso non riconosce, come dopo una revoca o un database ricreato:
      // la pagina si apre, ma alla prima chiamata l'app deve cancellarlo e chiedere l'accesso, non restare bloccata
      const ctx = await browser.newContext(SENZA_SESSIONE);
      const nome = A.cookie_rinnovo || "mm_rinnovo";
      await ctx.addCookies([{ name: nome, value: "nrt-sessione-revocata", url: URL_APP, httpOnly: true, sameSite: "Lax" }]);
      const p = await ctx.newPage();
      // piano.accesso.pagina_dati: una pagina che chiama le API all'apertura, se quella iniziale è statica
      await p.goto(URL_APP + (A.pagina_dati || PIANO.inizio || "/"), { waitUntil: "load", timeout: 60000 });
      const alLogin = await p.waitForURL((u) => u.pathname === (A.pagina || "/login"), { timeout: 20000 }).then(() => true, () => false);
      const rimasto = (await ctx.cookies()).some((c) => c.name === nome);
      cricchetto("sicurezza", "accesso: sessione revocata", alLogin && !rimasto, alLogin ? (rimasto ? "cookie non cancellato" : "") : `resta su ${new URL(p.url()).pathname}`);
      await ctx.close();
    });
    test("accesso: credenziali errate rifiutate senza dettagli", async ({ playwright }) => {
      const anonimo = await playwright.request.newContext(SENZA_SESSIONE);
      const r = await anonimo.post(URL_APP + A.api, { data: { email: "nrt-inesistente@example.invalid", password: "password-sbagliata-nrt" }, failOnStatusCode: false });
      const t = await r.text();
      cricchetto("sicurezza", "accesso: credenziali errate", [400, 401].includes(r.status()) && !TRACCIA_ERRORE.test(t) && !/set-cookie/i.test(Object.keys(r.headers()).join(" ")),
        `HTTP ${r.status()}`);
      await anonimo.dispose();
    });
    test("accesso: richiesta da un'altra origine rifiutata (CSRF)", async ({ playwright }) => {
      const anonimo = await playwright.request.newContext(SENZA_SESSIONE);
      const r = await anonimo.post(URL_APP + A.api, { headers: { Origin: "https://sito-estraneo.example" }, data: { email: "x@example.invalid", password: "x" }, failOnStatusCode: false });
      cricchetto("sicurezza", "accesso: origine estranea", r.status() === 403, `HTTP ${r.status()}`);
      await anonimo.dispose();
    });
  }
});
