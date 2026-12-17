// Tester dell'utente agnostico MetamIA: medie, storico e report.
// Le medie le calcola il codice: il modello dà solo i voti dei singoli casi.
import fs from "node:fs";
import path from "node:path";

const media = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
export const num = (x) => (x === null || x === undefined ? "n.v." : String(x).replace(".", ","));
const delta = (ora, prima) => {
  if (ora === null || ora === undefined || prima === null || prima === undefined) return "";
  const d = Math.round((ora - prima) * 10) / 10;
  return d > 0 ? `+${num(d)}` : d < 0 ? num(d) : "=";
};
const cella = (t) => String(t ?? "").replace(/\|/g, "/").replace(/\n+/g, " ");

/** Voti per funzionalità (media dei casi), per sezione (media delle funzionalità) e complessivo. */
export function calcolaQuadro(prodotto, risultati) {
  const sezioni = prodotto.sezioni.map((s) => {
    const funzionalita = s.funzionalita.map((f) => {
      const voci = risultati.flatMap((r) => r.valutazione.valutazioni.filter((v) => v.funzionalita === f.id).map((v) => ({ ...v, caso: r.caso })));
      const voti = voci.filter((v) => v.voto !== null).map((v) => v.voto);
      return { id: f.id, nome: f.nome, voto: media(voti), casi: voci.filter((v) => v.voto !== null).map((v) => v.caso), ambiente: voci.length > 0 && voci.every((v) => v.ambiente), voci };
    });
    return { id: s.id, nome: s.nome, voto: media(funzionalita.map((f) => f.voto).filter((v) => v !== null)), funzionalita };
  });
  const tutte = sezioni.flatMap((s) => s.funzionalita);
  const valutabili = tutte.filter((f) => !f.ambiente);
  return {
    voto: media(sezioni.map((s) => s.voto).filter((v) => v !== null)),
    sezioni,
    copertura: { valutate: valutabili.filter((f) => f.voto !== null).length, valutabili: valutabili.length, totale: tutte.length },
  };
}

export function leggiStorico(dir) {
  const f = path.join(dir, "storico.json");
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
}

export function vocestorico(meta, quadro) {
  return {
    data: meta.data, esecuzione: meta.esecuzione, commit: meta.commit, cervello: meta.cervello, modello: meta.modello,
    casi: meta.casi, completa: meta.completa, voto: quadro.voto, copertura: quadro.copertura,
    llm: meta.llmSimulato ? "simulato" : (meta.nonDisponibili || []).includes("llm") ? "assente" : "reale",
    sezioni: Object.fromEntries(quadro.sezioni.map((s) => [s.id, s.voto])),
    funzionalita: Object.fromEntries(quadro.sezioni.flatMap((s) => s.funzionalita.map((f) => [f.id, f.voto]))),
    costoUsd: meta.costo,
  };
}

export function scriviMarkdown({ meta, prodotto, quadro, risultati, giudizio, precedente, problemiTecnici }) {
  const pv = precedente || { sezioni: {}, funzionalita: {} };
  const persona = prodotto.persona;
  const esiti = risultati.reduce((a, r) => ((a[r.fine.esito] = (a[r.fine.esito] || 0) + 1), a), {});
  const out = [];
  out.push(`# Prova dell'utente agnostico — ${prodotto.nome}`, "");
  out.push(`Data: ${meta.dataLeggibile} · Persona: ${persona.nome ? persona.nome + ", " : ""}${persona.ruolo} · Modello: ${meta.cervello} (${meta.modello}) · Versione provata: ${meta.commit || "n.d."} · Durata: ${meta.durataMin} min${meta.costo ? ` · Costo del modello: ${meta.costo.toFixed(2)} USD` : ""}`, "");
  if (meta.nonValida) out.push(`> **Prova non valida**: ${meta.nonValida}. I voti non misurano il prodotto e la prova non è entrata nello storico.`, "");
  if (!meta.completa) out.push(`> Prova parziale: eseguiti ${meta.casi.length} casi su ${prodotto.casiTotali}. Il confronto con altre prove vale solo per le funzionalità provate.`, "");
  out.push("## Sintesi", "");
  out.push("| Misura | Valore |", "|---|---|");
  out.push(`| **Voto complessivo** | **${num(quadro.voto)}/10**${precedente ? ` (prova precedente ${num(precedente.voto)}, ${delta(quadro.voto, precedente.voto) || "n.d."})` : ""} |`);
  out.push(`| Casi d'uso | ${risultati.length}: ${Object.entries(esiti).map(([k, v]) => `${v} ${k}`).join(", ")} |`);
  out.push(`| Funzionalità valutate | ${quadro.copertura.valutate} su ${quadro.copertura.valutabili}${quadro.copertura.totale > quadro.copertura.valutabili ? ` (altre ${quadro.copertura.totale - quadro.copertura.valutabili} non valutabili in questo ambiente)` : ""} |`);
  out.push(`| Passi totali | ${risultati.reduce((s, r) => s + r.passi.length, 0)} |`);
  if (meta.llmSimulato) out.push(`| Modelli AI del prodotto | simulati da Claude: ${meta.llmSimulato.chiamate} chiamate, ${meta.llmSimulato.errori} errori, ${meta.llmSimulato.costo.toFixed(2)} USD |`);
  if (meta.nonDisponibili.length) out.push(`| Non disponibile nella prova | ${meta.nonDisponibili.join(", ")} |`);
  out.push("");
  out.push("## Voti per sezione", "", "| Sezione | Voto | Rispetto alla prova precedente |", "|---|---|---|");
  for (const s of quadro.sezioni) out.push(`| ${s.nome} | **${num(s.voto)}** | ${delta(s.voto, pv.sezioni[s.id])} |`);
  out.push("", "## Quadro delle funzionalità", "", "| Sezione | Funzionalità | Voto | Δ | Casi |", "|---|---|---|---|---|");
  for (const s of quadro.sezioni) for (const f of s.funzionalita) {
    out.push(`| ${s.nome} | ${f.nome} | ${f.ambiente ? "n.v. (ambiente)" : num(f.voto)} | ${delta(f.voto, pv.funzionalita[f.id])} | ${f.casi.join(", ")} |`);
  }
  out.push("", "## Giudizio della persona", "", giudizio.giudizio || "", "");
  if (giudizio.priorita?.length) { out.push("**Priorità di miglioramento**", ""); giudizio.priorita.forEach((p, i) => out.push(`${i + 1}. ${p}`)); out.push(""); }

  out.push("## Casi d'uso", "");
  for (const r of risultati) {
    const caso = meta.casiCompleti.find((c) => c.id === r.caso);
    out.push(`### ${r.caso} — ${r.titolo}`, "");
    out.push(`**Contesto.** ${caso.contesto}`, "", `**Obiettivo.** ${caso.obiettivo}`, "");
    out.push(`**Com'è andata.** ${r.passi.length} passi in ${Math.round(r.durata / 1000)} s · esito: **${r.fine.esito}** — ${r.fine.sintesi}`, "");
    out.push("| Funzionalità | Voto | Motivo |", "|---|---|---|");
    for (const v of r.valutazione.valutazioni) out.push(`| ${cella(prodotto.mappa.get(v.funzionalita)?.nome || v.funzionalita)} | ${v.ambiente ? "n.v. (ambiente)" : num(v.voto)} | ${cella(v.motivo)}${v.prova ? ` _(${cella(v.prova)})_` : ""} |`);
    out.push("");
    if (r.valutazione.bene.length) out.push("**Bene**", "", ...r.valutazione.bene.map((x) => `- ${x}`), "");
    if (r.valutazione.male.length) out.push("**Male**", "", ...r.valutazione.male.map((x) => `- ${x}`), "");
    if (r.valutazione.difetti.length) {
      out.push("**Difetti trovati**", "", "| Gravità | Passo | Descrizione |", "|---|---|---|");
      for (const d of r.valutazione.difetti) out.push(`| ${cella(d.gravita)} | ${cella(d.passo)} | ${cella(d.descrizione)} |`);
      out.push("");
    }
    out.push("<details><summary>Diario dei passi</summary>", "");
    for (const p of r.passi) {
      const a = p.azione || {};
      const dett = a.azione === "scrivi" ? ` «${cella(String(a.testo).slice(0, 120))}»` : a.azione === "vai" ? ` ${a.percorso}` : a.azione === "carica" ? ` ${a.file}` : a.azione === "fine" ? ` (${a.esito})` : "";
      const esito = p.esito ? (p.esito.ok ? `${(p.esito.ms / 1000).toFixed(1)} s` : `non riuscita: ${cella(p.esito.esito)}`) : "";
      out.push(`${p.n}. \`${p.indirizzo}\` **${a.azione}**${p.bersaglio ? ` «${cella(p.bersaglio)}»` : ""}${dett}${esito ? ` → ${esito}` : ""}${p.osservazione ? ` — _${cella(p.osservazione)}_` : ""}`);
    }
    out.push("", "</details>", "");
  }

  const nonValutate = quadro.sezioni.flatMap((s) => s.funzionalita.filter((f) => f.voto === null && !f.ambiente).map((f) => ({ f, s })));
  if (nonValutate.length) {
    out.push("## Funzionalità non valutate", "", "| Funzionalità | Perché |", "|---|---|");
    for (const { f } of nonValutate) out.push(`| ${f.nome} | ${cella(f.voci.map((v) => `${v.caso}: ${v.motivo}`).join(" · ") || "nessun caso eseguito la prevedeva")} |`);
    out.push("");
  }
  if (problemiTecnici.length) {
    out.push("## Errori tecnici registrati dal browser", "", "| Volte | Tipo | Errore |", "|---|---|---|");
    for (const p of problemiTecnici.slice(0, 40)) out.push(`| ${p.volte} | ${p.tipo} | ${cella(p.testo)} |`);
    out.push("");
  }
  out.push("## Metodo e limiti", "");
  out.push(`- La persona è interpretata da un modello linguistico che vede solo lo schermo (testo e comandi), agisce con clic, scrittura e caricamento di file come un utente, e non conosce il codice né la documentazione del prodotto.`);
  out.push(`- I voti dei singoli casi sono del modello; medie per funzionalità, sezione e prodotto, tempi ed errori tecnici sono calcolati dal codice.`);
  out.push(`- I voti di un modello variano da una prova all'altra: confronta prove fatte con lo stesso modello e considera significative le differenze di almeno 1 punto su una funzionalità.`);
  if (meta.llmSimulato) {
    const l = meta.llmSimulato;
    out.push(`- I modelli linguistici del prodotto (chat e pipeline AI) sono stati simulati da Claude con il simulatore del tester: riceve prompt, strumenti e formato chiesti dal prodotto e risponde come il modello configurato. ${l.chiamate} chiamate, ${l.errori} errori, ${l.costo.toFixed(2)} USD (${Object.entries(l.modelli).map(([k, v]) => `${k}: ${v}`).join("; ") || "nessuna chiamata"}). I voti delle funzioni AI misurano prompt, strumenti e interfaccia del prodotto con un modello capace, non la qualità del modello configurato in produzione.`);
  }
  if (meta.nonDisponibili.length) out.push(`- Funzionalità che richiedono ${meta.nonDisponibili.join(", ")} sono segnate «n.v. (ambiente)» e non entrano nelle medie.`);
  out.push("");
  return out.join("\n");
}
