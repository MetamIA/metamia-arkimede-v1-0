// Tester dell'utente agnostico MetamIA: il modello che interpreta la persona.
// Unico punto di creazione dei client: claude-cli (Claude Code già installato e collegato),
// anthropic (API), openai (qualunque endpoint compatibile: OpenAI, Groq, modello locale) e
// copione (deterministico, per collaudare il motore senza modello).
import { spawn } from "node:child_process";

export const CERVELLI = ["claude-cli", "anthropic", "openai", "copione"];

const PREDEFINITI = {
  "claude-cli": "sonnet",
  anthropic: "claude-sonnet-5-5",
  openai: "gpt-5-mini",
  copione: "copione",
};

/** Estrae il primo oggetto JSON da una risposta (tollera testo e recinti ``` attorno). */
export function estraiJson(testo) {
  const t = String(testo || "").replace(/```(?:json)?/g, "");
  const inizio = t.indexOf("{");
  if (inizio < 0) throw new Error("nessun JSON nella risposta");
  let profondita = 0, inStringa = false, escape = false;
  for (let i = inizio; i < t.length; i++) {
    const c = t[i];
    if (inStringa) { if (escape) escape = false; else if (c === "\\") escape = true; else if (c === '"') inStringa = false; continue; }
    if (c === '"') inStringa = true;
    else if (c === "{") profondita++;
    else if (c === "}" && --profondita === 0) return JSON.parse(t.slice(inizio, i + 1));
  }
  throw new Error("JSON incompleto nella risposta");
}

export function claudeCli(modello, { timeoutMs = 240000 } = {}) {
  return async ({ sistema, messaggio }) => {
    const args = ["-p", "--system-prompt", sistema, "--tools", "", "--model", modello, "--output-format", "json",
      "--no-session-persistence", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands"];
    const out = await new Promise((ok, ko) => {
      const pr = spawn(process.env.CLAUDE_BIN || "claude", args, { stdio: ["pipe", "pipe", "pipe"] });
      let so = "", se = "";
      const timer = setTimeout(() => { pr.kill("SIGKILL"); ko(new Error("claude: tempo scaduto")); }, timeoutMs);
      pr.stdout.on("data", (d) => (so += d));
      pr.stderr.on("data", (d) => (se += d));
      pr.on("error", (e) => { clearTimeout(timer); ko(new Error(`claude non avviabile (${e.message}): installa Claude Code o usa --cervello anthropic|openai`)); });
      pr.on("close", (code) => { clearTimeout(timer); code === 0 ? ok(so) : ko(new Error(`claude è uscito con ${code}: ${(se || so).slice(0, 300)}`)); });
      pr.stdin.end(messaggio);
    });
    const r = JSON.parse(out);
    if (r.is_error) throw new Error(`claude: ${String(r.result).slice(0, 300)}`);
    return { testo: r.result, costo: r.total_cost_usd || 0 };
  };
}

function anthropic(modello) {
  return async ({ sistema, messaggio }) => {
    const chiave = process.env.ANTHROPIC_API_KEY;
    if (!chiave) throw new Error("manca ANTHROPIC_API_KEY");
    const r = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": chiave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: modello, max_tokens: 4000, system: sistema, messages: [{ role: "user", content: messaggio }] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(`anthropic ${r.status}: ${JSON.stringify(d).slice(0, 300)}`);
    return { testo: d.content.filter((b) => b.type === "text").map((b) => b.text).join(""), costo: 0, token: d.usage };
  };
}

function openai(modello) {
  return async ({ sistema, messaggio }) => {
    const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const r = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.OPENAI_API_KEY || "nessuna"}` },
      body: JSON.stringify({ model: modello, response_format: { type: "json_object" }, messages: [{ role: "system", content: sistema }, { role: "user", content: messaggio }] }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(`openai ${r.status}: ${JSON.stringify(d).slice(0, 300)}`);
    return { testo: d.choices[0].message.content, costo: 0, token: d.usage };
  };
}

// Copione: le azioni vengono da caso.copione, i voti da caso.copioneVoti (predefinito 7).
function copione() {
  return async ({ scopo, caso, passo, funzionalita }) => {
    if (scopo === "azione") {
      const a = (caso.copione || [])[passo] || { azione: "fine", esito: "riuscito", sintesi: "copione terminato" };
      return { testo: JSON.stringify({ pensiero: "copione", azione: a }), costo: 0 };
    }
    if (scopo === "valutazione") {
      const valutazioni = funzionalita.map((f) => ({ funzionalita: f, voto: caso.copioneVoti?.[f] ?? 7, motivo: "voto del copione", prova: `passo ${passo}` }));
      return { testo: JSON.stringify({ valutazioni, bene: ["copione"], male: [], difetti: [] }), costo: 0 };
    }
    return { testo: JSON.stringify({ giudizio: "Giudizio del copione.", priorita: ["nessuna"] }), costo: 0 };
  };
}

export function creaCervello(nome, modello) {
  if (!CERVELLI.includes(nome)) throw new Error(`cervello sconosciuto «${nome}»: usa ${CERVELLI.join(", ")}`);
  const m = modello || PREDEFINITI[nome];
  const chiama = { "claude-cli": claudeCli, anthropic, openai, copione }[nome](m);
  let costo = 0, chiamate = 0;
  return {
    nome, modello: m,
    get costo() { return costo; },
    get chiamate() { return chiamate; },
    /** Chiede una risposta JSON; ritenta due volte se la chiamata fallisce o il JSON non è valido. */
    async chiediJson(richiesta) {
      let ultimo;
      for (let tentativo = 0; tentativo < 3; tentativo++) {
        try {
          const msg = tentativo && ultimo ? richiesta.messaggio + `\n\n(La risposta precedente non era valida: ${ultimo.message}. Rispondi SOLO con il JSON richiesto.)` : richiesta.messaggio;
          const r = await chiama({ ...richiesta, messaggio: msg });
          chiamate++;
          costo += r.costo || 0;
          return estraiJson(r.testo);
        } catch (e) {
          ultimo = e;
          if (nome === "copione") throw e;
          await new Promise((ok) => setTimeout(ok, 2000 * (tentativo + 1)));
        }
      }
      throw ultimo;
    },
  };
}
