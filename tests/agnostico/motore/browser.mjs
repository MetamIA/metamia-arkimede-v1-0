// Tester dell'utente agnostico MetamIA: il browser che la persona usa.
// La persona non vede il codice: riceve solo ciò che un utente vede (testo della pagina, comandi
// visibili numerati, messaggi di errore) e agisce con clic, scrittura, caricamento di file e tasti.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const SELETTORE = [
  "a[href]", "button", "input", "textarea", "select", "summary",
  "[role=button]", "[role=link]", "[role=tab]", "[role=menuitem]", "[role=option]", "[role=checkbox]",
  "[role=switch]", "[role=combobox]", "[role=radio]", "[role=slider]", "[contenteditable='']", "[contenteditable=true]",
].join(",");

// Gira nella pagina: numera i comandi visibili e raccoglie il testo (prima la finestra di dialogo, se aperta).
function rilevaPagina({ sel, maxComandi, maxTesto }) {
  // numeri stabili: un comando tiene il suo numero finché resta nella pagina; i nuovi prendono numeri nuovi
  if (!window.__agnN) window.__agnN = 0;
  const visibile = (e) => {
    const r = e.getBoundingClientRect();
    const s = getComputedStyle(e);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  const pulisci = (t, n = 90) => (t || "").replace(/\s+/g, " ").trim().slice(0, n);
  const dialoghi = [...document.querySelectorAll("[role=dialog],[role=alertdialog],[aria-modal='true'],dialog[open]")].filter(visibile);
  const radice = dialoghi.length ? dialoghi[dialoghi.length - 1] : document.body;
  const H = window.innerHeight;
  const candidati = [...radice.querySelectorAll(sel)].filter((e) => visibile(e) || (e.tagName === "INPUT" && e.type === "file"));
  // comandi fatti con div o span cliccabili (cursore a mano): si prende l'elemento più esterno
  for (const e of radice.querySelectorAll("div,span,li,td,tr,p,label,img,svg,h2,h3,h4")) {
    if (getComputedStyle(e).cursor !== "pointer" || e.closest(sel) || e.querySelector(sel)) continue;
    const padre = e.parentElement;
    if (padre && getComputedStyle(padre).cursor === "pointer") continue;
    if (visibile(e) && (e.innerText || e.getAttribute("aria-label") || e.getAttribute("title"))) candidati.push(e);
  }
  // prima i comandi nella parte visibile dello schermo, poi gli altri nell'ordine della pagina
  const inVista = (e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < H; };
  candidati.sort((a, b) => Number(inVista(b)) - Number(inVista(a)));
  const scelti = candidati.slice(0, maxComandi);
  for (const e of scelti) if (!e.hasAttribute("data-agn")) e.setAttribute("data-agn", String(++window.__agnN));
  scelti.sort((a, b) => Number(a.getAttribute("data-agn")) - Number(b.getAttribute("data-agn")));
  const comandi = [];
  for (const e of scelti) {
    const n = Number(e.getAttribute("data-agn"));
    const tag = e.tagName.toLowerCase();
    const ruolo = e.getAttribute("role");
    let tipo = ruolo || tag;
    if (tag === "input") tipo = e.type === "file" ? "file" : e.type === "checkbox" || e.type === "radio" ? e.type : "campo";
    if (tag === "textarea" || e.isContentEditable) tipo = "campo";
    if (tag === "a") tipo = "link";
    if (!e.matches(sel)) tipo = "cliccabile";
    let etichetta = e.getAttribute("aria-label") || "";
    if (!etichetta && e.labels && e.labels[0]) etichetta = e.labels[0].innerText;
    if (!etichetta && tag !== "input" && tag !== "textarea" && tag !== "select") etichetta = e.innerText;
    if (!etichetta) etichetta = e.getAttribute("placeholder") || e.getAttribute("title") || e.getAttribute("name") || "";
    if (!etichetta) { const img = e.querySelector("img[alt],svg[aria-label]"); if (img) etichetta = img.getAttribute("alt") || img.getAttribute("aria-label"); }
    if (!etichetta) { const icona = [...(e.querySelector("svg")?.classList || [])].find((c) => c.startsWith("lucide-")); if (icona) etichetta = "icona " + icona.slice(7).replace(/-/g, " "); }
    const voce = { n, tipo, testo: pulisci(etichetta) };
    const riga = e.closest("tr");
    if (riga && riga.cells && riga.cells[0] && !riga.cells[0].contains(e)) voce.riga = pulisci(riga.cells[0].innerText, 40);
    if (tag === "input" || tag === "textarea") {
      if (e.type === "checkbox" || e.type === "radio") voce.selezionato = e.checked;
      else if (e.type !== "file" && e.value) voce.valore = pulisci(e.value, 60);
      if (e.placeholder && voce.testo !== pulisci(e.placeholder)) voce.suggerimento = pulisci(e.placeholder, 50);
    }
    if (tag === "select") voce.opzioni = [...e.options].slice(0, 25).map((o) => pulisci(o.text, 60)), voce.valore = pulisci(e.selectedOptions[0]?.text, 40);
    if (ruolo === "tab" || ruolo === "switch" || ruolo === "checkbox") voce.selezionato = e.getAttribute("aria-selected") === "true" || e.getAttribute("aria-checked") === "true";
    if (e.disabled || e.getAttribute("aria-disabled") === "true") voce.disattivo = true;
    if (!inVista(e)) voce.fuoriVista = true;
    comandi.push(voce);
  }
  const testoDi = (el) => (el.innerText || "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  // Testo lungo: si tiene l'inizio (intestazione e menu) e la parte che la persona ha sullo schermo, così scorrendo
  // (anche dentro un riquadro, come la cronologia di una chat) legge davvero il resto della pagina.
  const W = window.innerWidth;
  const fisso = new Map();
  const eFisso = (el) => {
    if (!el || el === document.body) return false;
    if (fisso.has(el)) return fisso.get(el);
    const pos = getComputedStyle(el).position;
    const v = pos === "fixed" || pos === "sticky" || eFisso(el.parentElement);
    fisso.set(el, v);
    return v;
  };
  const riquadri = new Map();
  const ritaglio = (el) => {
    // rettangolo visibile dell'elemento: schermo intersecato con i riquadri che scorrono o tagliano il contenuto
    if (!el || el === document.body || el === document.documentElement) return { top: 0, bottom: H, left: 0, right: W };
    if (riquadri.has(el)) return riquadri.get(el);
    const sopra = ritaglio(el.parentElement);
    const st = getComputedStyle(el);
    let r = sopra;
    if (/(auto|scroll|hidden|clip)/.test(st.overflowY + st.overflowX)) {
      const b = el.getBoundingClientRect();
      r = { top: Math.max(sopra.top, b.top), bottom: Math.min(sopra.bottom, b.bottom), left: Math.max(sopra.left, b.left), right: Math.min(sopra.right, b.right) };
    }
    riquadri.set(el, r);
    return r;
  };
  const finestra = (el, pieno, max) => {
    if (pieno.length <= max) return pieno;
    const testa = Math.min(700, Math.floor(max / 6));
    const minuscolo = pieno.toLowerCase();
    const posizioni = [];
    const giro = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let nodo = giro.nextNode(), visti = 0; nodo && visti < 20000 && posizioni.length < 40; nodo = giro.nextNode(), visti++) {
      const frase = nodo.textContent.replace(/\s+/g, " ").trim();
      if (frase.length < 12 || !nodo.parentElement || eFisso(nodo.parentElement)) continue;
      const rg = document.createRange(); rg.selectNodeContents(nodo);
      const b = rg.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      const c = ritaglio(nodo.parentElement);
      if (b.bottom <= c.top || b.top >= c.bottom || b.right <= c.left || b.left >= c.right) continue;
      const i = minuscolo.indexOf(frase.slice(0, 50).toLowerCase(), testa);
      if (i >= 0) posizioni.push(i);
    }
    const corpo = max - testa;
    let inizio = testa;
    if (posizioni.length) inizio = Math.max(testa, Math.min(...posizioni) - 300);
    if (inizio + corpo > pieno.length) inizio = Math.max(testa, pieno.length - corpo);
    const fine = Math.min(pieno.length, inizio + corpo);
    return pieno.slice(0, testa)
      + (inizio > testa ? `\n[... ${inizio - testa} caratteri sopra: scorri in su per leggerli]\n` : "")
      + pieno.slice(inizio, fine)
      + (fine < pieno.length ? `\n[... altri ${pieno.length - fine} caratteri sotto: scorri in giù, filtra o apri il dettaglio]` : "");
  };
  const testo = dialoghi.length
    ? "[FINESTRA APERTA]\n" + finestra(radice, testoDi(radice), maxTesto) + "\n[PAGINA SOTTO]\n" + testoDi(document.body).slice(0, Math.floor(maxTesto / 3))
    : finestra(document.body, testoDi(document.body), maxTesto);
  return { titolo: document.title, testo, comandi, altriComandi: Math.max(0, candidati.length - maxComandi), dialogo: dialoghi.length > 0 };
}

const IGNORA = /favicon|__nextjs|_next\/webpack|hot-update|\/__vite|sockjs|analytics|vercel-insights|_vercel/;

export class Browser {
  constructor({ url, visibile = false, cartellaDocumenti, cartellaSchermate, maxTesto = 5000, maxComandi = 110, attesaMassima = 15000 }) {
    this.base = url.replace(/\/$/, "");
    this.visibile = visibile;
    this.cartellaDocumenti = cartellaDocumenti;
    this.cartellaSchermate = cartellaSchermate;
    this.maxTesto = maxTesto;
    this.maxComandi = maxComandi;
    this.attesaMassima = attesaMassima;
    this.inCorso = new Set();
    this.problemi = [];
    this.storiaProblemi = [];
  }

  async avvia() {
    const { chromium } = require("playwright");
    this.browser = await chromium.launch({ headless: !this.visibile });
  }

  async nuovaSessione(statoAccesso) {
    if (this.contesto) await this.contesto.close();
    this.contesto = await this.browser.newContext({
      viewport: { width: 1440, height: 900 }, locale: "it-IT", timezoneId: "Europe/Rome", acceptDownloads: true,
      storageState: statoAccesso || undefined, httpCredentials: this.credenzialiHttp || undefined,
    });
    // stampa (window.print) e nuove schede: in un browser senza finestra non si vedono, quindi si annotano
    await this.contesto.addInitScript(() => { window.print = () => { window.__agnStampa = true; }; });
    this.pagina = await this.contesto.newPage();
    this.contesto.on("page", (nuova) => { if (nuova !== this.pagina) this.ultimoAvviso = `si è aperta una nuova scheda: ${this.breve(nuova.url())}`; });
    this.inCorso.clear();
    this.problemi = [];
    const p = this.pagina;
    p.on("request", (r) => this.inCorso.add(r));
    p.on("requestfinished", (r) => this.inCorso.delete(r));
    p.on("requestfailed", (r) => {
      this.inCorso.delete(r);
      const err = r.failure()?.errorText || "";
      if (!IGNORA.test(r.url()) && !/ERR_ABORTED|cancelled/i.test(err)) this.segnala("rete", `${r.method()} ${this.breve(r.url())} non riuscita (${err})`);
    });
    p.on("response", (r) => {
      if (r.status() >= 400 && !IGNORA.test(r.url())) this.segnala("http", `${r.request().method()} ${this.breve(r.url())} → ${r.status()}`);
    });
    p.on("console", (m) => { if (m.type() === "error" && !IGNORA.test(m.text())) this.segnala("console", m.text().slice(0, 200)); });
    p.on("pageerror", (e) => this.segnala("pagina", String(e.message || e).slice(0, 200)));
    p.on("dialog", async (d) => { this.ultimoAvviso = `${d.type()}: ${d.message()}`; await d.accept().catch(() => {}); });
    p.on("download", (d) => { this.ultimoScaricamento = d.suggestedFilename(); });
  }

  breve(u) {
    try { const x = new URL(u); return (x.origin === this.base ? "" : x.host) + x.pathname; } catch { return u.slice(0, 80); }
  }

  segnala(tipo, testo) {
    const voce = { tipo, testo };
    if (!this.problemi.some((p) => p.testo === testo)) this.problemi.push(voce);
    this.storiaProblemi.push(voce);
  }

  /** Aspetta che la pagina smetta di caricare (o il tempo massimo) e restituisce i millisecondi. */
  async attendiQuiete(massimo = this.attesaMassima) {
    const t0 = Date.now();
    await this.pagina.waitForLoadState("domcontentloaded", { timeout: massimo }).catch(() => {});
    let quieteDa = 0;
    while (Date.now() - t0 < massimo) {
      const attive = [...this.inCorso].filter((r) => !IGNORA.test(r.url()) && !["eventsource", "websocket"].includes(r.resourceType())).length;
      if (attive === 0) { if (!quieteDa) quieteDa = Date.now(); if (Date.now() - quieteDa >= 500) break; } else quieteDa = 0;
      await this.pagina.waitForTimeout(100);
    }
    return Date.now() - t0;
  }

  async vai(percorso) {
    const t0 = Date.now();
    await this.pagina.goto(percorso.startsWith("http") ? percorso : this.base + percorso, { waitUntil: "domcontentloaded", timeout: 60000 });
    await this.attendiQuiete();
    return Date.now() - t0;
  }

  /** Accesso deterministico (credenziali di prova del prodotto): la persona inizia già dentro. */
  async accedi(accesso) {
    // accesso.http: { utente, password } per i prodotti protetti da HTTP Basic
    if (accesso?.http) this.credenzialiHttp = { username: String(accesso.http.utente), password: String(accesso.http.password) };
    if (!accesso || !accesso.pagina) return null;
    await this.nuovaSessione();
    await this.vai(accesso.pagina);
    for (const passo of accesso.passi || []) {
      if (passo.riempi) await this.pagina.fill(passo.riempi, String(passo.valore ?? ""), { timeout: 15000 });
      if (passo.clicca) await this.pagina.click(passo.clicca, { timeout: 15000 });
      if (passo.attendi) await this.pagina.waitForTimeout(passo.attendi);
    }
    await this.attendiQuiete();
    if (accesso.attendiUrl) await this.pagina.waitForURL((u) => u.pathname.includes(accesso.attendiUrl), { timeout: 30000 });
    if (accesso.verifica && !(await this.pagina.locator(accesso.verifica).count())) throw new Error(`accesso non riuscito: non trovo ${accesso.verifica} in ${this.pagina.url()}`);
    return this.contesto.storageState();
  }

  async osserva() {
    let dati;
    try {
      dati = await this.pagina.evaluate(rilevaPagina, { sel: SELETTORE, maxComandi: this.maxComandi, maxTesto: this.maxTesto });
    } catch (e) {
      await this.pagina.waitForTimeout(1000);
      dati = await this.pagina.evaluate(rilevaPagina, { sel: SELETTORE, maxComandi: this.maxComandi, maxTesto: this.maxTesto });
    }
    const u = new URL(this.pagina.url());
    const oss = {
      indirizzo: u.pathname + u.search, ...dati,
      richiesteInCorso: [...this.inCorso].filter((r) => !IGNORA.test(r.url()) && !["eventsource", "websocket", "image", "font", "stylesheet"].includes(r.resourceType())).length,
      problemi: this.problemi.splice(0),
    };
    if (await this.pagina.evaluate(() => { const v = window.__agnStampa; window.__agnStampa = false; return v; }).catch(() => false))
      this.ultimoAvviso = "si è aperta la finestra di stampa del browser con questa pagina (stampa o salva in PDF)";
    if (this.ultimoAvviso) { oss.avviso = this.ultimoAvviso; this.ultimoAvviso = null; }
    if (this.ultimoScaricamento) { oss.scaricato = this.ultimoScaricamento; this.ultimoScaricamento = null; }
    return oss;
  }

  async schermata(nome) {
    if (!this.cartellaSchermate) return null;
    const file = path.join(this.cartellaSchermate, nome + ".jpg");
    await this.pagina.screenshot({ path: file, type: "jpeg", quality: 55 }).catch(() => {});
    return file;
  }

  comando(n) {
    return this.pagina.locator(`[data-agn="${Number(n)}"]`).first();
  }

  /** Esegue un'azione della persona. Restituisce { ok, esito, ms } senza mai lanciare eccezioni. */
  async esegui(a) {
    const t0 = Date.now();
    const p = this.pagina;
    try {
      switch (a.azione) {
        case "clicca": {
          const c = this.comando(a.id);
          if (!(await c.count())) return this.fallita(t0, `il comando ${a.id} non c'è più nella pagina`);
          await c.click({ timeout: 8000 }).catch(async (e) => {
            if (/intercepts pointer|not visible|outside of the viewport/i.test(e.message)) await c.click({ timeout: 4000, force: true });
            else throw e;
          });
          break;
        }
        case "scrivi": {
          const c = this.comando(a.id);
          if (!(await c.count())) return this.fallita(t0, `il campo ${a.id} non c'è più nella pagina`);
          // campo vero: si riempie; testo modificabile o controllo che apre una ricerca (combobox): clic e digitazione
          const tipo = await c.evaluate((e) => (e.isContentEditable ? "editabile" : /^(INPUT|TEXTAREA)$/.test(e.tagName) ? "campo" : "altro"));
          if (tipo === "campo") await c.fill(String(a.testo ?? ""), { timeout: 8000 });
          else {
            await c.click({ timeout: 8000 });
            if (tipo === "editabile") await p.keyboard.press("ControlOrMeta+A");
            await p.keyboard.type(String(a.testo ?? ""), { delay: 5 });
          }
          if (a.invio) { if (tipo === "campo") await c.press("Enter"); else await p.keyboard.press("Enter"); }
          break;
        }
        case "seleziona": {
          const c = this.comando(a.id);
          // la persona vede le etichette accorciate: si sceglie l'opzione che coincide, poi quella che inizia o contiene il testo
          const voluto = String(a.valore ?? "").replace(/\s+/g, " ").trim().toLowerCase();
          if (!(await c.evaluate((e) => e.tagName === "SELECT"))) {
            // menu personalizzato (combobox, listbox): si apre e si clicca l'opzione, se non è già aperto
            const opzioniAperte = () => p.locator('[role="option"]:visible, [role="menuitem"]:visible, [role="menuitemradio"]:visible, [cmdk-item]:visible');
            if (!(await opzioniAperte().count())) { await c.click({ timeout: 8000 }); await p.waitForTimeout(400); }
            const elenco = opzioniAperte();
            const testi = (await elenco.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim().toLowerCase());
            let i = testi.findIndex((t) => t === voluto);
            if (i < 0 && voluto) i = testi.findIndex((t) => t.startsWith(voluto));
            if (i < 0 && voluto) i = testi.findIndex((t) => t.includes(voluto));
            if (i < 0) { await p.keyboard.press("Escape").catch(() => {}); throw new Error(`nessuna opzione «${a.valore}» nel menu`); }
            await elenco.nth(i).click({ timeout: 5000 });
            break;
          }
          const opzioni = await c.evaluate((e) => [...e.options].map((o) => ({ valore: o.value, testo: o.text.replace(/\s+/g, " ").trim().toLowerCase() })));
          const scelta = opzioni.find((o) => o.testo === voluto || o.valore.toLowerCase() === voluto)
            || opzioni.find((o) => voluto && o.testo.startsWith(voluto))
            || opzioni.find((o) => voluto && o.testo.includes(voluto));
          if (!scelta) throw new Error(`nessuna opzione «${a.valore}» nell'elenco`);
          await c.selectOption(scelta.valore, { timeout: 5000 });
          break;
        }
        case "carica": {
          const file = path.join(this.cartellaDocumenti, path.basename(String(a.file || "")));
          const c = this.comando(a.id);
          const tipo = await c.evaluate((e) => (e.tagName === "INPUT" ? e.type : "")).catch(() => "");
          if (tipo === "file") await c.setInputFiles(file);
          else {
            const [sceltaFile] = await Promise.all([p.waitForEvent("filechooser", { timeout: 6000 }), c.click()]);
            await sceltaFile.setFiles(file);
          }
          break;
        }
        case "tasto": await p.keyboard.press(String(a.tasto || "Enter")); break;
        case "vai": await this.vai(String(a.percorso || "/")); break;
        case "scorri": await p.mouse.move(720, 500); await p.mouse.wheel(0, a.direzione === "su" ? -700 : 700); break;
        case "attendi": await p.waitForTimeout(Math.min(60, Math.max(1, Number(a.secondi) || 5)) * 1000); break;
        case "indietro": await p.goBack({ timeout: 15000 }); break;
        default: return this.fallita(t0, `azione sconosciuta: ${a.azione}`);
      }
    } catch (e) {
      return this.fallita(t0, String(e.message || e).split("\n")[0].slice(0, 200));
    }
    const attesa = await this.attendiQuiete();
    return { ok: true, esito: "eseguita", ms: Date.now() - t0, attesa };
  }

  fallita(t0, esito) {
    return { ok: false, esito, ms: Date.now() - t0 };
  }

  async chiudi() {
    await this.browser?.close().catch(() => {});
  }
}
