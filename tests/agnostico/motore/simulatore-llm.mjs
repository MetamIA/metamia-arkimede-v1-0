#!/usr/bin/env node
// Tester dell'utente agnostico MetamIA: simulatore dei modelli linguistici del prodotto.
//
// Quando l'ambiente di prova non ha credito per il modello vero (OpenAI, Anthropic, Groq, Gemini),
// il prodotto viene puntato qui: ogni richiesta viene girata a Claude (Claude Code già collegato),
// che risponde come farebbe il modello chiesto, seguendo le istruzioni e gli strumenti del prodotto.
// Così chat e pipeline AI si provano davvero, con risposte vere e non con un modello finto.
//
//   node tests/agnostico/motore/simulatore-llm.mjs [--porta 4010] [--modello haiku|sonnet] [--paralleli 4] [--registro file.jsonl]
//
// Dialetti accettati (stessi percorsi delle API vere, con o senza /v1 e /openai/v1):
//   OpenAI   POST /v1/chat/completions (tool, JSON, streaming) · /v1/responses (tool, JSON, streaming,
//            previous_response_id) · /v1/embeddings (vettori deterministici, float o base64) · GET /v1/models
//   Anthropic POST /v1/messages (tool, streaming)
//   Gemini   POST /v1beta/models/<m>:generateContent e :streamGenerateContent (tool, JSON)
//   GET /statistiche   chiamate, costo, errori, tempi (letto dal motore per il report)
//
// Collegamento del prodotto: OPENAI_BASE_URL=http://<host>:4010/v1, ANTHROPIC_BASE_URL=http://<host>:4010,
// oppure, per i server Node che non leggono un indirizzo dall'ambiente (es. AI SDK di Groq e Gemini),
// NODE_OPTIONS="--import <motore>/reindirizza-llm.mjs" con SIMULATORE_LLM_URL=http://<host>:4010.
//
// Scelta del modello Claude: --modello lo fissa; senza, i modelli «piccoli» chiesti dal prodotto
// (mini, nano, flash, haiku, llama, instant…) diventano haiku e gli altri sonnet.
import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";
import { claudeCli, estraiJson } from "./cervelli.mjs";

const SISTEMA = `Stai facendo le veci di un modello linguistico chiamato via API da un'applicazione software che è in prova con utenti reali.
Ricevi la richiesta completa dell'applicazione: le sue istruzioni di sistema, gli strumenti (function calling) che puoi chiamare, la conversazione e il formato di uscita richiesto.
Rispondi esattamente come risponderebbe un buon modello a quella richiesta:
- segui le istruzioni di sistema dell'applicazione (lingua, ruolo, formato, lunghezza) come se fossero le tue;
- usa solo i dati presenti nella richiesta o restituiti dagli strumenti: non inventare cifre, nomi o fatti; se un dato manca e c'è uno strumento adatto, chiamalo; se non c'è, dillo;
- non dire mai di essere Claude, un simulatore o un sostituto: sei il modello dell'applicazione;
- non hai accesso al web né ad altri strumenti oltre a quelli elencati.
Restituisci SOLO un oggetto JSON, senza testo attorno:
{"testo": "<la tua risposta all'applicazione>", "chiamate": [{"nome": "<strumento>", "argomenti": { ... }}]}
- "chiamate" è vuoto se non chiami strumenti; quando chiami strumenti "testo" può essere vuoto;
- argomenti conformi allo schema dei parametri dello strumento;
- se è richiesto un formato JSON, "testo" è una STRINGA che contiene quel JSON valido.`;

const PICCOLI = /mini|nano|flash|lite|haiku|llama|instant|8b|small|rapido|luna/i;

// ───────────────────────────── richiesta normalizzata ─────────────────────────────
// { dialetto, modello, sistema[], turni[{ruolo, testo}], strumenti[{nome, descrizione, parametri}],
//   scelta: auto|none|required|<nome>, formato: null | {schema?}, stream, maxToken }

const testoDi = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));

function allegato(mime, dati, nome) {
  if (mime && /^(text\/|application\/(json|xml|csv))/.test(mime) && dati) {
    try { return `[allegato ${nome || mime}]\n` + Buffer.from(dati, "base64").toString("utf8"); } catch { /* sotto */ }
  }
  return `[allegato ${nome || mime || "file"}: contenuto non leggibile come testo]`;
}

// parti OpenAI (chat e responses), Anthropic e Gemini → testo
function parti(contenuto) {
  if (contenuto == null) return "";
  if (typeof contenuto === "string") return contenuto;
  if (!Array.isArray(contenuto)) return testoDi(contenuto);
  return contenuto.map((p) => {
    if (typeof p === "string") return p;
    if (p.text != null) return p.text;                                         // text, input_text, output_text
    if (p.type === "image_url" || p.type === "input_image" || p.type === "image") return "[immagine allegata]";
    if (p.type === "input_file" || p.type === "file") return p.file_data ? allegato(String(p.file_data).split(";")[0].replace("data:", ""), String(p.file_data).split(",")[1], p.filename) : `[file ${p.filename || p.file_id || ""}]`;
    if (p.type === "document") return p.source?.type === "text" ? p.source.data : allegato(p.source?.media_type, p.source?.data, p.title);
    if (p.inlineData) return allegato(p.inlineData.mimeType, p.inlineData.data);
    if (p.type === "refusal") return p.refusal;
    return "";
  }).filter(Boolean).join("\n");
}

function daChat(c) {
  const r = { dialetto: "chat", modello: c.model, sistema: [], turni: [], strumenti: [], scelta: "auto", formato: null, stream: !!c.stream, usoInStream: !!c.stream_options?.include_usage };
  for (const m of c.messages || []) {
    if (m.role === "system" || m.role === "developer") r.sistema.push(parti(m.content));
    else if (m.role === "user") r.turni.push({ ruolo: "utente", testo: parti(m.content) });
    else if (m.role === "assistant") {
      const ch = (m.tool_calls || []).map((t) => `chiamata a ${t.function?.name} con ${t.function?.arguments} [id ${t.id}]`);
      if (m.function_call) ch.push(`chiamata a ${m.function_call.name} con ${m.function_call.arguments}`);
      r.turni.push({ ruolo: "assistente", testo: [parti(m.content), ...ch].filter(Boolean).join("\n") });
    } else if (m.role === "tool" || m.role === "function") r.turni.push({ ruolo: "strumento", testo: `risultato ${m.name || m.tool_call_id || ""}: ${parti(m.content)}` });
  }
  r.strumenti = (c.tools || []).filter((t) => t.type === "function" || t.function).map((t) => ({ nome: t.function.name, descrizione: t.function.description, parametri: t.function.parameters }));
  for (const f of c.functions || []) r.strumenti.push({ nome: f.name, descrizione: f.description, parametri: f.parameters });
  const tc = c.tool_choice ?? c.function_call;
  if (tc === "none" || tc === "required") r.scelta = tc;
  else if (tc && typeof tc === "object") r.scelta = tc.function?.name || tc.name || "auto";
  const rf = c.response_format;
  if (rf?.type === "json_object") r.formato = {};
  if (rf?.type === "json_schema") r.formato = { schema: rf.json_schema?.schema, nome: rf.json_schema?.name };
  return r;
}

const memoriaRisposte = new Map(); // id → turni completi (per previous_response_id)

function daResponses(c) {
  const r = { dialetto: "responses", modello: c.model, sistema: [], turni: [], strumenti: [], scelta: "auto", formato: null, stream: !!c.stream };
  if (c.previous_response_id && memoriaRisposte.has(c.previous_response_id)) {
    const prec = memoriaRisposte.get(c.previous_response_id);
    r.sistema.push(...prec.sistema); r.turni.push(...prec.turni);
  }
  if (c.instructions) r.sistema.push(testoDi(c.instructions));
  const voci = typeof c.input === "string" ? [{ role: "user", content: c.input }] : c.input || [];
  for (const v of voci) {
    if (v.type === "function_call") r.turni.push({ ruolo: "assistente", testo: `chiamata a ${v.name} con ${v.arguments} [id ${v.call_id}]` });
    else if (v.type === "function_call_output") r.turni.push({ ruolo: "strumento", testo: `risultato ${v.call_id}: ${testoDi(v.output)}` });
    else if (v.type === "reasoning" || v.type === "web_search_call") continue;
    else if (v.role === "system" || v.role === "developer") r.sistema.push(parti(v.content));
    else if (v.role === "assistant") r.turni.push({ ruolo: "assistente", testo: parti(v.content) });
    else r.turni.push({ ruolo: "utente", testo: parti(v.content) });
  }
  r.strumenti = (c.tools || []).filter((t) => t.type === "function").map((t) => ({ nome: t.name, descrizione: t.description, parametri: t.parameters }));
  if ((c.tools || []).some((t) => /web_search|file_search/.test(t.type))) r.sistema.push("(La ricerca web e la ricerca nei file non sono disponibili per questa richiesta.)");
  const tc = c.tool_choice;
  if (tc === "none" || tc === "required") r.scelta = tc;
  else if (tc && typeof tc === "object" && tc.name) r.scelta = tc.name;
  const f = c.text?.format;
  if (f?.type === "json_object") r.formato = {};
  if (f?.type === "json_schema") r.formato = { schema: f.schema, nome: f.name };
  return r;
}

function daAnthropic(c) {
  const r = { dialetto: "anthropic", modello: c.model, sistema: [], turni: [], strumenti: [], scelta: "auto", formato: null, stream: !!c.stream };
  if (c.system) r.sistema.push(parti(c.system));
  for (const m of c.messages || []) {
    const blocchi = typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content || [];
    const testi = [], risultati = [];
    for (const b of blocchi) {
      if (b.type === "tool_use") testi.push(`chiamata a ${b.name} con ${JSON.stringify(b.input)} [id ${b.id}]`);
      else if (b.type === "tool_result") risultati.push(`risultato ${b.tool_use_id}: ${parti(b.content)}`);
      else if (b.type === "thinking" || b.type === "redacted_thinking") continue;
      else testi.push(parti([b]));
    }
    if (risultati.length) r.turni.push({ ruolo: "strumento", testo: risultati.join("\n") });
    if (testi.filter(Boolean).length) r.turni.push({ ruolo: m.role === "assistant" ? "assistente" : "utente", testo: testi.filter(Boolean).join("\n") });
  }
  r.strumenti = (c.tools || []).filter((t) => t.input_schema).map((t) => ({ nome: t.name, descrizione: t.description, parametri: t.input_schema }));
  const tc = c.tool_choice;
  if (tc?.type === "any") r.scelta = "required";
  else if (tc?.type === "none") r.scelta = "none";
  else if (tc?.type === "tool") r.scelta = tc.name;
  return r;
}

function daGemini(c, modello, stream) {
  const r = { dialetto: "gemini", modello, sistema: [], turni: [], strumenti: [], scelta: "auto", formato: null, stream };
  const si = c.systemInstruction || c.system_instruction;
  if (si) r.sistema.push(parti(si.parts || si));
  for (const m of c.contents || []) {
    const testi = [];
    for (const p of m.parts || []) {
      if (p.functionCall) testi.push(`chiamata a ${p.functionCall.name} con ${JSON.stringify(p.functionCall.args)}`);
      else if (p.functionResponse) r.turni.push({ ruolo: "strumento", testo: `risultato ${p.functionResponse.name}: ${JSON.stringify(p.functionResponse.response)}` });
      else testi.push(parti([p]));
    }
    if (testi.filter(Boolean).length) r.turni.push({ ruolo: m.role === "model" ? "assistente" : "utente", testo: testi.filter(Boolean).join("\n") });
  }
  for (const t of c.tools || []) for (const f of t.functionDeclarations || t.function_declarations || []) r.strumenti.push({ nome: f.name, descrizione: f.description, parametri: f.parameters });
  const gc = c.generationConfig || c.generation_config || {};
  if (/json/.test(gc.responseMimeType || gc.response_mime_type || "")) r.formato = { schema: gc.responseSchema || gc.response_schema || gc.responseJsonSchema };
  const modo = c.toolConfig?.functionCallingConfig?.mode;
  if (modo === "NONE") r.scelta = "none"; else if (modo === "ANY") r.scelta = "required";
  return r;
}

// ───────────────────────────── richiesta → Claude ─────────────────────────────
function messaggioPerClaude(r) {
  const out = [`Modello richiesto dall'applicazione: ${r.modello || "non indicato"}`];
  if (r.sistema.filter(Boolean).length) out.push("=== ISTRUZIONI DI SISTEMA DELL'APPLICAZIONE ===", r.sistema.filter(Boolean).join("\n\n"));
  if (r.strumenti.length && r.scelta !== "none") {
    out.push("=== STRUMENTI CHE PUOI CHIAMARE ===");
    for (const s of r.strumenti) out.push(`- ${s.nome}: ${s.descrizione || ""}\n  parametri: ${JSON.stringify(s.parametri || {})}`);
    out.push(r.scelta === "required" ? "Devi chiamare almeno uno strumento." : r.scelta !== "auto" ? `Devi chiamare lo strumento ${r.scelta}.` : "Chiama gli strumenti solo se servono per rispondere; puoi chiamarne più di uno insieme.");
  }
  out.push("=== CONVERSAZIONE ===");
  for (const t of r.turni) out.push(`[${t.ruolo}]\n${t.testo}`);
  if (r.formato) {
    out.push("=== FORMATO DI USCITA RICHIESTO ===", `"testo" deve contenere SOLO un JSON valido${r.formato.schema ? " conforme a questo schema:\n" + JSON.stringify(r.formato.schema) : " (oggetto)"}.`);
  }
  out.push("Rispondi ora con il JSON {\"testo\": ..., \"chiamate\": [...]}.");
  return out.join("\n\n");
}

function modelloClaude(richiesto, fisso) {
  if (fisso) return fisso;
  return PICCOLI.test(String(richiesto || "")) ? "haiku" : "sonnet";
}

function interpreta(grezzo, r) {
  let busta;
  try { busta = estraiJson(grezzo); } catch { busta = null; }
  if (!busta || (busta.testo === undefined && busta.chiamate === undefined)) busta = { testo: grezzo, chiamate: [] };
  let testo = busta.testo == null ? "" : busta.testo;
  if (typeof testo !== "string") testo = JSON.stringify(testo);
  const nomi = new Set(r.strumenti.map((s) => s.nome));
  const chiamate = (Array.isArray(busta.chiamate) ? busta.chiamate : []).filter((c) => c && nomi.has(c.nome) && r.scelta !== "none")
    .map((c) => ({ nome: c.nome, argomenti: c.argomenti && typeof c.argomenti === "object" ? c.argomenti : {} }));
  if (r.formato && !chiamate.length) {
    try { JSON.parse(testo); } catch { testo = JSON.stringify(estraiJson(testo)); } // lancia se non c'è JSON: si ritenta
  }
  if ((r.scelta === "required" || (r.scelta !== "auto" && r.scelta !== "none")) && !chiamate.length) throw new Error("lo strumento richiesto non è stato chiamato");
  return { testo, chiamate };
}

// ───────────────────────────── risposta → dialetto ─────────────────────────────
const nuovoId = (p) => p + crypto.randomBytes(12).toString("hex");
const stima = (s) => Math.max(1, Math.ceil(String(s || "").length / 4));
const pezzi = (s, n = 60) => { const a = []; for (let i = 0; i < s.length; i += n) a.push(s.slice(i, i + n)); return a.length ? a : [""]; };

function sse(res) {
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" });
  return { evento: (tipo, dati) => res.write((tipo ? `event: ${tipo}\n` : "") + `data: ${typeof dati === "string" ? dati : JSON.stringify(dati)}\n\n`), fine: () => res.end() };
}

function rispondiChat(res, r, e, uso) {
  const id = nuovoId("chatcmpl-"), created = Math.floor(Date.now() / 1000);
  const tool_calls = e.chiamate.map((c) => ({ id: nuovoId("call_"), type: "function", function: { name: c.nome, arguments: JSON.stringify(c.argomenti) } }));
  const finish = tool_calls.length ? "tool_calls" : "stop";
  const usage = { prompt_tokens: uso.ingresso, completion_tokens: uso.uscita, total_tokens: uso.ingresso + uso.uscita };
  if (!r.stream) {
    const message = { role: "assistant", content: tool_calls.length && !e.testo ? null : e.testo, refusal: null };
    if (tool_calls.length) message.tool_calls = tool_calls;
    return json(res, 200, { id, object: "chat.completion", created, model: r.modello, choices: [{ index: 0, message, finish_reason: finish, logprobs: null }], usage, system_fingerprint: "simulatore" });
  }
  const s = sse(res);
  const chunk = (delta, finish_reason = null) => s.evento(null, { id, object: "chat.completion.chunk", created, model: r.modello, choices: [{ index: 0, delta, finish_reason, logprobs: null }] });
  chunk({ role: "assistant", content: "" });
  if (e.testo) for (const p of pezzi(e.testo)) chunk({ content: p });
  if (tool_calls.length) chunk({ tool_calls: tool_calls.map((t, index) => ({ index, ...t })) });
  chunk({}, finish);
  if (r.usoInStream) s.evento(null, { id, object: "chat.completion.chunk", created, model: r.modello, choices: [], usage });
  s.evento(null, "[DONE]"); s.fine();
}

function rispondiResponses(res, r, e, uso) {
  const id = nuovoId("resp_"), created_at = Math.floor(Date.now() / 1000);
  const output = [];
  if (e.testo || !e.chiamate.length) output.push({ type: "message", id: nuovoId("msg_"), status: "completed", role: "assistant", content: [{ type: "output_text", text: e.testo, annotations: [] }] });
  for (const c of e.chiamate) output.push({ type: "function_call", id: nuovoId("fc_"), call_id: nuovoId("call_"), name: c.nome, arguments: JSON.stringify(c.argomenti), status: "completed" });
  const risposta = { id, object: "response", created_at, status: "completed", model: r.modello, output, output_text: e.testo, error: null, incomplete_details: null,
    usage: { input_tokens: uso.ingresso, output_tokens: uso.uscita, total_tokens: uso.ingresso + uso.uscita, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } };
  memoriaRisposte.set(id, { sistema: r.sistema, turni: [...r.turni, { ruolo: "assistente", testo: [e.testo, ...e.chiamate.map((c) => `chiamata a ${c.nome} con ${JSON.stringify(c.argomenti)}`)].filter(Boolean).join("\n") }] });
  if (memoriaRisposte.size > 500) memoriaRisposte.delete(memoriaRisposte.keys().next().value);
  if (!r.stream) return json(res, 200, risposta);
  const s = sse(res);
  let seq = 0;
  const ev = (type, dati) => s.evento(type, { type, sequence_number: seq++, ...dati });
  ev("response.created", { response: { ...risposta, status: "in_progress", output: [], output_text: "" } });
  output.forEach((item, output_index) => {
    if (item.type === "message") {
      ev("response.output_item.added", { output_index, item: { ...item, status: "in_progress", content: [] } });
      ev("response.content_part.added", { output_index, item_id: item.id, content_index: 0, part: { type: "output_text", text: "", annotations: [] } });
      for (const p of pezzi(e.testo)) ev("response.output_text.delta", { output_index, item_id: item.id, content_index: 0, delta: p });
      ev("response.output_text.done", { output_index, item_id: item.id, content_index: 0, text: e.testo });
      ev("response.content_part.done", { output_index, item_id: item.id, content_index: 0, part: item.content[0] });
    } else {
      ev("response.output_item.added", { output_index, item: { ...item, status: "in_progress", arguments: "" } });
      ev("response.function_call_arguments.delta", { output_index, item_id: item.id, delta: item.arguments });
      ev("response.function_call_arguments.done", { output_index, item_id: item.id, arguments: item.arguments });
    }
    ev("response.output_item.done", { output_index, item });
  });
  ev("response.completed", { response: risposta });
  s.fine();
}

function rispondiAnthropic(res, r, e, uso) {
  const id = nuovoId("msg_");
  const content = [];
  if (e.testo || !e.chiamate.length) content.push({ type: "text", text: e.testo });
  for (const c of e.chiamate) content.push({ type: "tool_use", id: nuovoId("toolu_"), name: c.nome, input: c.argomenti });
  const stop_reason = e.chiamate.length ? "tool_use" : "end_turn";
  const usage = { input_tokens: uso.ingresso, output_tokens: uso.uscita, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  if (!r.stream) return json(res, 200, { id, type: "message", role: "assistant", model: r.modello, content, stop_reason, stop_sequence: null, usage });
  const s = sse(res);
  const ev = (type, dati) => s.evento(type, { type, ...dati });
  ev("message_start", { message: { id, type: "message", role: "assistant", model: r.modello, content: [], stop_reason: null, stop_sequence: null, usage: { ...usage, output_tokens: 1 } } });
  content.forEach((b, index) => {
    if (b.type === "text") {
      ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      for (const p of pezzi(b.text)) ev("content_block_delta", { index, delta: { type: "text_delta", text: p } });
    } else {
      ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    }
    ev("content_block_stop", { index });
  });
  ev("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: uso.uscita } });
  ev("message_stop", {});
  s.fine();
}

function rispondiGemini(res, r, e, uso) {
  const parts = [];
  if (e.testo || !e.chiamate.length) parts.push({ text: e.testo });
  for (const c of e.chiamate) parts.push({ functionCall: { name: c.nome, args: c.argomenti } });
  const corpo = (p, fine) => ({ candidates: [{ content: { role: "model", parts: p }, ...(fine ? { finishReason: "STOP" } : {}), index: 0 }],
    usageMetadata: { promptTokenCount: uso.ingresso, candidatesTokenCount: uso.uscita, totalTokenCount: uso.ingresso + uso.uscita }, modelVersion: r.modello });
  if (!r.stream) return json(res, 200, corpo(parts, true));
  const s = sse(res);
  const testi = e.testo ? pezzi(e.testo, 200) : [];
  testi.forEach((t, i) => s.evento(null, corpo([{ text: t }], i === testi.length - 1 && !e.chiamate.length)));
  if (e.chiamate.length) s.evento(null, corpo(parts.filter((p) => p.functionCall), true));
  if (!testi.length && !e.chiamate.length) s.evento(null, corpo([{ text: "" }], true));
  s.fine();
}

// ───────────────────────────── embedding deterministici ─────────────────────────────
// Feature hashing di parole e trigrammi, normalizzato: testi simili danno vettori vicini
// (recupero lessicale), sempre uguali fra una prova e l'altra.
function vettore(testo, dim) {
  const v = new Float32Array(dim);
  const t = String(testo || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const parole = t.match(/[a-z0-9]+/g) || [];
  const aggiungi = (s, peso) => { const h = crypto.createHash("md5").update(s).digest(); const i = h.readUInt32LE(0) % dim; v[i] += (h[4] & 1 ? 1 : -1) * peso; };
  for (const p of parole) { aggiungi("w:" + p, 1); const q = `#${p}#`; for (let i = 0; i + 3 <= q.length; i++) aggiungi("t:" + q.slice(i, i + 3), 0.3); }
  let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1;
  for (let i = 0; i < dim; i++) v[i] /= n;
  return v;
}

function embeddings(res, c) {
  const ingressi = Array.isArray(c.input) ? c.input : [c.input];
  const dim = Number(c.dimensions) || (/large/.test(c.model || "") ? 3072 : 1536);
  const data = ingressi.map((x, index) => {
    const v = vettore(Array.isArray(x) ? x.join(" ") : x, dim);
    return { object: "embedding", index, embedding: c.encoding_format === "base64" ? Buffer.from(v.buffer).toString("base64") : Array.from(v) };
  });
  const tok = ingressi.reduce((s, x) => s + stima(x), 0);
  json(res, 200, { object: "list", data, model: c.model, usage: { prompt_tokens: tok, total_tokens: tok } });
}

// ───────────────────────────── server ─────────────────────────────
function json(res, stato, corpo) {
  res.writeHead(stato, { "content-type": "application/json" });
  res.end(JSON.stringify(corpo));
}

function errore(res, dialetto, stato, messaggio) {
  if (dialetto === "anthropic") return json(res, stato, { type: "error", error: { type: "api_error", message: messaggio } });
  if (dialetto === "gemini") return json(res, stato, { error: { code: stato, message: messaggio, status: "INTERNAL" } });
  return json(res, stato, { error: { message: messaggio, type: "server_error", code: null } });
}

export function avviaSimulatore({ porta = 4010, host = "0.0.0.0", modello = null, paralleli = 4, registro = null, timeoutMs = 240000, log = console.log } = {}) {
  const stat = { avvio: new Date().toISOString(), chiamate: 0, errori: 0, costo: 0, ms: 0, perDialetto: {}, perModello: {} };
  let attivi = 0;
  const coda = [];
  const prendi = () => new Promise((ok) => (attivi < paralleli ? (attivi++, ok()) : coda.push(ok)));
  const lascia = () => { const n = coda.shift(); n ? n() : attivi--; };

  async function genera(r) {
    const mc = modelloClaude(r.modello, modello);
    const chiama = claudeCli(mc, { timeoutMs });
    const messaggio = messaggioPerClaude(r);
    let ultimo;
    await prendi();
    const t0 = Date.now();
    try {
      for (let tentativo = 0; tentativo < 2; tentativo++) {
        try {
          const extra = tentativo ? `\n\n(La risposta precedente non era valida: ${ultimo.message}. Rispondi SOLO con il JSON richiesto.)` : "";
          const out = await chiama({ sistema: SISTEMA, messaggio: messaggio + extra });
          stat.costo += out.costo || 0;
          const e = interpreta(out.testo, r);
          const ms = Date.now() - t0;
          stat.chiamate++; stat.ms += ms;
          stat.perDialetto[r.dialetto] = (stat.perDialetto[r.dialetto] || 0) + 1;
          stat.perModello[`${r.modello} → ${mc}`] = (stat.perModello[`${r.modello} → ${mc}`] || 0) + 1;
          if (registro) fs.appendFileSync(registro, JSON.stringify({ ora: new Date().toISOString(), dialetto: r.dialetto, modello: r.modello, claude: mc, ms, costo: out.costo, strumenti: r.strumenti.length, chiamate: e.chiamate.map((c) => c.nome), testo: e.testo.slice(0, 300) }) + "\n");
          log?.(`[simulatore] ${r.dialetto} ${r.modello} → ${mc} in ${(ms / 1000).toFixed(1)} s${e.chiamate.length ? " · strumenti " + e.chiamate.map((c) => c.nome).join(", ") : ""}`);
          return { e, uso: { ingresso: stima(messaggio), uscita: stima(e.testo + JSON.stringify(e.chiamate)) } };
        } catch (err) { ultimo = err; }
      }
      throw ultimo;
    } finally { lascia(); }
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    const p = url.pathname.replace(/\/+$/, "");
    if (req.method === "GET" && p.endsWith("/statistiche")) return json(res, 200, { ...stat, attivi, inCoda: coda.length });
    if (req.method === "GET" && /\/models$/.test(p)) return json(res, 200, { object: "list", data: ["gpt-5.4-mini", "gpt-5.5", "claude-sonnet-4-6", "llama-3.3-70b-versatile", "gemini-2.0-flash"].map((id) => ({ id, object: "model", owned_by: "simulatore" })) });
    if (req.method === "GET" && (p === "" || p.endsWith("/salute") || p.endsWith("/health"))) return json(res, 200, { ok: true, simulatore: true });
    if (req.method !== "POST") return json(res, 404, { error: { message: `percorso non gestito: ${req.method} ${p}` } });
    let corpo = "";
    for await (const d of req) corpo += d;
    let c;
    try { c = corpo ? JSON.parse(corpo) : {}; } catch { return json(res, 400, { error: { message: "JSON non valido" } }); }
    let r, rispondi;
    const gem = p.match(/\/models\/([^/:]+):(generateContent|streamGenerateContent)$/);
    if (p.endsWith("/chat/completions")) { r = daChat(c); rispondi = rispondiChat; }
    else if (p.endsWith("/responses")) { r = daResponses(c); rispondi = rispondiResponses; }
    else if (p.endsWith("/messages")) { r = daAnthropic(c); rispondi = rispondiAnthropic; }
    else if (gem) { r = daGemini(c, gem[1], gem[2] === "streamGenerateContent"); rispondi = rispondiGemini; }
    else if (p.endsWith("/embeddings")) return embeddings(res, c);
    else return json(res, 404, { error: { message: `percorso non gestito: ${p}` } });
    try {
      const { e, uso } = await genera(r);
      rispondi(res, r, e, uso);
    } catch (err) {
      stat.errori++;
      log?.(`[simulatore] errore ${r.dialetto} ${r.modello}: ${err.message}`);
      if (!res.headersSent) errore(res, r.dialetto, 500, `simulatore: ${err.message}`);
      else res.end();
    }
  });
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  return new Promise((ok) => server.listen(porta, host, () => { log?.(`Simulatore LLM su http://${host}:${porta} (modello Claude: ${modello || "haiku per i modelli piccoli, sonnet per gli altri"}, ${paralleli} in parallelo)`); ok({ server, stat }); }));
}

// Avvio da riga di comando
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith("--")) a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
  avviaSimulatore({ porta: Number(a.porta) || 4010, host: a.host || "0.0.0.0", modello: a.modello || null, paralleli: Number(a.paralleli) || 4, registro: a.registro || null });
}
