#!/usr/bin/env node
// Tester dell'utente agnostico MetamIA: comando di avvio.
//
//   node tests/agnostico/motore/esegui.mjs [opzioni]
//     --url http://localhost:3010     indirizzo del prodotto avviato (predefinito: prodotto.json → url)
//     --cervello claude-cli           claude-cli | anthropic | openai | copione
//     --modello sonnet                modello del cervello (predefinito per ciascun cervello)
//     --casi id1,id2                  solo alcuni casi (prova parziale)
//     --passi 35                      passi massimi per caso
//     --senza llm                     capacità non disponibili nell'ambiente (separate da virgola)
//     --llm-simulato http://h:4010    i modelli del prodotto sono simulati da Claude (simulatore-llm.mjs): il report lo dichiara con chiamate e costo
//     --visibile                      mostra il browser
//     --senza-schermate               non salva le schermate dei passi
//     --uscita <cartella>             dove scrivere il report (predefinito: esiti/<data>)
//     --verifica                      controlla solo il pacchetto (nessun browser, nessun modello)
//
// Uscite: esiti/<data>/report.md, report.json, schermate/; storico.json con i voti di ogni prova.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { caricaPacchetto, espandi } from "./pacchetto.mjs";
import { creaCervello } from "./cervelli.mjs";
import { Browser } from "./browser.mjs";
import { eseguiCaso, valutaCaso, giudizioFinale } from "./agente.mjs";
import { calcolaQuadro, leggiStorico, vocestorico, scriviMarkdown, num } from "./report.mjs";

const qui = path.dirname(new URL(import.meta.url).pathname);

function argomenti(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) continue;
    const nome = k.slice(2);
    const succ = argv[i + 1];
    if (succ === undefined || succ.startsWith("--")) a[nome] = true;
    else { a[nome] = succ; i++; }
  }
  return a;
}

function commitDi(dir) {
  try { return execSync("git rev-parse --short HEAD", { cwd: dir, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return null; }
}

async function main() {
  const arg = argomenti(process.argv.slice(2));
  const dirPacchetto = path.resolve(arg.pacchetto || path.join(qui, ".."));
  const pacchetto = caricaPacchetto(dirPacchetto);
  if (pacchetto.problemi.length) {
    console.error(`Pacchetto non valido (${dirPacchetto}):\n` + pacchetto.problemi.map((p) => "  - " + p).join("\n"));
    process.exit(1);
  }
  const nFunz = pacchetto.funzionalita.size;
  console.log(`Pacchetto ${pacchetto.prodotto.nome}: ${pacchetto.prodotto.sezioni.length} sezioni, ${nFunz} funzionalità, ${pacchetto.casi.length} casi — valido`);
  if (arg.verifica) return;

  const adesso = new Date();
  const esecuzione = adesso.toISOString().slice(2, 16).replace(/[-T:]/g, "").slice(0, 10);
  const oggi = adesso.toLocaleDateString("it-IT", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Rome" });
  const ctx = { esecuzione, oggi: adesso.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" }) };
  const prodotto = espandi(pacchetto.prodotto, ctx);
  prodotto.mappa = pacchetto.funzionalita;
  prodotto.casiTotali = pacchetto.casi.length;
  const scelti = arg.casi ? String(arg.casi).split(",").map((s) => s.trim()) : null;
  const casi = espandi(pacchetto.casi, ctx).filter((c) => !scelti || scelti.includes(c.id));
  if (!casi.length) { console.error("Nessun caso corrisponde a --casi"); process.exit(1); }
  const nonDisponibili = arg.senza ? String(arg.senza).split(",").map((s) => s.trim()).filter(Boolean) : [];
  const opzioni = { oggi, nonDisponibili, maxPassi: Number(arg.passi) || prodotto.maxPassi || 35, schermate: !arg["senza-schermate"] };

  const dirUscita = path.resolve(arg.uscita || path.join(dirPacchetto, "esiti", adesso.toISOString().slice(0, 16).replace("T", "_").replace(":", "")));
  const dirSchermate = path.join(dirUscita, "schermate");
  fs.mkdirSync(dirSchermate, { recursive: true });

  const cervello = creaCervello(arg.cervello || "claude-cli", arg.modello);
  const browser = new Browser({ url: arg.url || prodotto.url || "http://localhost:3000", visibile: !!arg.visibile, cartellaDocumenti: path.join(dirPacchetto, "documenti"), cartellaSchermate: opzioni.schermate ? dirSchermate : null });
  const urlSimulatore = typeof arg["llm-simulato"] === "string" ? arg["llm-simulato"].replace(/\/$/, "") : null;
  const statSimulatore = async () => { try { return await (await fetch(urlSimulatore + "/statistiche")).json(); } catch { return null; } };
  const simInizio = urlSimulatore ? await statSimulatore() : null;
  if (urlSimulatore && !simInizio) { console.error(`Simulatore LLM non raggiungibile su ${urlSimulatore}: avvialo con node motore/simulatore-llm.mjs`); process.exit(1); }
  const t0 = Date.now();
  const risultati = [];
  const salvaParziale = () => fs.writeFileSync(path.join(dirUscita, "parziale.json"), JSON.stringify(risultati, null, 1));
  console.log(`Prova su ${browser.base} con ${cervello.nome} (${cervello.modello}): ${casi.length} casi, massimo ${opzioni.maxPassi} passi ciascuno`);
  try {
    await browser.avvia();
    const statoAccesso = prodotto.accesso ? await browser.accedi(prodotto.accesso) : null;
    let guastiDiFila = 0;
    for (const caso of casi) {
      if (guastiDiFila >= 2) { console.log(`\n■ ${caso.id}: saltato, il modello della persona non risponde`); continue; }
      console.log(`\n▶ ${caso.id}: ${caso.titolo}`);
      await browser.nuovaSessione(caso.senzaAccesso ? null : statoAccesso);
      const svolgimento = await eseguiCaso({ browser, cervello, prodotto, caso, opzioni, log: arg.silenzioso ? null : console.log });
      console.log(`  esito: ${svolgimento.fine.esito} — ${svolgimento.fine.sintesi}`);
      guastiDiFila = svolgimento.fine.guastoCervello ? guastiDiFila + 1 : 0;
      let valutazione;
      try {
        valutazione = await valutaCaso({ cervello, prodotto, caso, svolgimento, funzionalita: pacchetto.funzionalita, opzioni });
      } catch (e) {
        valutazione = { valutazioni: caso.funzionalita.map((id) => ({ funzionalita: id, voto: null, motivo: `valutazione non riuscita: ${e.message}` })), bene: [], male: [], difetti: [] };
      }
      console.log("  voti: " + valutazione.valutazioni.map((v) => `${v.funzionalita} ${num(v.voto)}`).join(", "));
      risultati.push({ ...svolgimento, valutazione });
      salvaParziale();
    }
  } finally {
    await browser.chiudi();
  }

  const quadro = calcolaQuadro(prodotto, risultati);
  const giudizio = await giudizioFinale({ cervello, prodotto, quadro, risultati, opzioni });
  const conteggio = new Map();
  for (const p of browser.storiaProblemi) { const k = p.tipo + "|" + p.testo; conteggio.set(k, { ...p, volte: (conteggio.get(k)?.volte || 0) + 1 }); }
  const problemiTecnici = [...conteggio.values()].sort((a, b) => b.volte - a.volte);
  const storico = leggiStorico(dirPacchetto);
  let llmSimulato = null;
  if (urlSimulatore) {
    const f = (await statSimulatore()) || simInizio;
    const modelli = {};
    for (const [k, v] of Object.entries(f.perModello || {})) { const d = v - (simInizio.perModello?.[k] || 0); if (d > 0) modelli[k] = d; }
    llmSimulato = { url: urlSimulatore, chiamate: f.chiamate - simInizio.chiamate, errori: f.errori - simInizio.errori, costo: f.costo - simInizio.costo, modelli };
  }
  // una prova in cui il modello della persona ha smesso di rispondere non misura il prodotto: niente storico
  const guasti = risultati.filter((r) => r.fine.guastoCervello).length + (casi.length - risultati.length);
  const nonValida = guasti ? `${guasti} casi su ${casi.length} interrotti o saltati perché il modello della persona non ha risposto` : null;
  const meta = {
    data: adesso.toISOString(), dataLeggibile: adesso.toLocaleString("it-IT", { timeZone: "Europe/Rome" }), esecuzione,
    commit: commitDi(dirPacchetto), cervello: cervello.nome, modello: cervello.modello, costo: cervello.costo,
    casi: casi.map((c) => c.id), casiCompleti: casi, completa: !scelti, nonDisponibili, llmSimulato, nonValida, durataMin: Math.round((Date.now() - t0) / 60000),
  };
  // si confronta con l'ultima prova fatta con lo stesso cervello e lo stesso modo dei modelli del prodotto (reale, simulato, assente)
  const modoLlm = llmSimulato ? "simulato" : nonDisponibili.includes("llm") ? "assente" : "reale";
  const precedente = [...storico].reverse().find((s) => s.cervello === meta.cervello && (s.llm || "assente") === modoLlm)
    || [...storico].reverse().find((s) => s.cervello === meta.cervello) || storico[storico.length - 1];
  fs.writeFileSync(path.join(dirUscita, "report.md"), scriviMarkdown({ meta, prodotto, quadro, risultati, giudizio, precedente, problemiTecnici }));
  fs.writeFileSync(path.join(dirUscita, "report.json"), JSON.stringify({ meta: { ...meta, casiCompleti: undefined }, quadro, giudizio, risultati, problemiTecnici }, null, 1));
  fs.rmSync(path.join(dirUscita, "parziale.json"), { force: true });
  if (nonValida) console.log(`\n⚠ Prova NON VALIDA (${nonValida}): non entra nello storico. Ripetila quando il modello risponde.`);
  else if (!arg["senza-storico"]) {
    storico.push({ ...vocestorico(meta, quadro), report: path.relative(dirPacchetto, path.join(dirUscita, "report.md")) });
    fs.writeFileSync(path.join(dirPacchetto, "storico.json"), JSON.stringify(storico, null, 2) + "\n");
  }
  console.log(`\nVoto complessivo ${num(quadro.voto)}/10` + (precedente ? ` (precedente ${num(precedente.voto)})` : ""));
  for (const s of quadro.sezioni) console.log(`  ${s.nome.padEnd(34)} ${num(s.voto)}`);
  console.log(`Funzionalità valutate ${quadro.copertura.valutate}/${quadro.copertura.valutabili} · ${cervello.chiamate} chiamate al modello${cervello.costo ? ` · ${cervello.costo.toFixed(2)} USD` : ""}`);
  if (llmSimulato) console.log(`Modelli del prodotto simulati da Claude: ${llmSimulato.chiamate} chiamate, ${llmSimulato.errori} errori, ${llmSimulato.costo.toFixed(2)} USD`);
  console.log(`Report: ${path.join(dirUscita, "report.md")}`);
}

main().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
