// Tester dell'utente agnostico MetamIA: caricamento e controllo del pacchetto di un prodotto.
// Componente standard: la versione di riferimento è nel framework (standard/tester), le copie nei
// prodotti (tests/agnostico/motore) devono restare identiche.
//
// Un pacchetto è la cartella tests/agnostico di un prodotto:
//   prodotto.json  persona, accesso, catalogo delle funzionalità divise in sezioni
//   casi.json      casi d'uso realistici, ognuno con le funzionalità che mette alla prova
//   documenti/     file che la persona può caricare (lettere, estratti, fogli di calcolo...)
import fs from "node:fs";
import path from "node:path";

export const AZIONI = ["clicca", "scrivi", "seleziona", "carica", "tasto", "vai", "scorri", "attendi", "indietro", "fine"];

function leggiJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    throw new Error(`${path.basename(file)} non leggibile: ${e.message}`);
  }
}

/** Sostituisce {{esecuzione}}, {{oggi}} e ${VAR:-predefinito} nei testi del pacchetto. */
export function espandi(valore, ctx) {
  if (typeof valore === "string") {
    return valore
      .replace(/\{\{esecuzione\}\}/g, ctx.esecuzione)
      .replace(/\{\{oggi\}\}/g, ctx.oggi)
      .replace(/\$\{([A-Z0-9_]+)(?::-([^}]*))?\}/g, (_, nome, pred) => process.env[nome] ?? pred ?? "");
  }
  if (Array.isArray(valore)) return valore.map((v) => espandi(v, ctx));
  if (valore && typeof valore === "object") return Object.fromEntries(Object.entries(valore).map(([k, v]) => [k, espandi(v, ctx)]));
  return valore;
}

/** Carica il pacchetto e restituisce { prodotto, casi, funzionalita (mappa id → voce), problemi }. */
export function caricaPacchetto(dir) {
  const prodotto = leggiJson(path.join(dir, "prodotto.json"));
  const casi = leggiJson(path.join(dir, "casi.json"));
  const problemi = controllaPacchetto(prodotto, casi, dir);
  const funzionalita = new Map();
  for (const s of prodotto.sezioni || []) for (const f of s.funzionalita || []) funzionalita.set(f.id, { ...f, sezione: s.id, nomeSezione: s.nome });
  return { dir, prodotto, casi, funzionalita, problemi };
}

/** Regole: ogni funzionalità è provata da almeno un caso, ogni caso cita funzionalità esistenti e documenti presenti. */
export function controllaPacchetto(prodotto, casi, dir) {
  const problemi = [];
  const req = (cond, msg) => { if (!cond) problemi.push(msg); };
  req(prodotto.id && prodotto.nome, "prodotto.json: servono id e nome");
  req(prodotto.persona && prodotto.persona.ruolo && prodotto.persona.profilo, "prodotto.json: la persona deve avere ruolo e profilo");
  req(Array.isArray(prodotto.sezioni) && prodotto.sezioni.length, "prodotto.json: nessuna sezione");
  const ids = new Set();
  for (const s of prodotto.sezioni || []) {
    req(s.id && s.nome, `sezione senza id o nome`);
    req(Array.isArray(s.funzionalita) && s.funzionalita.length, `sezione «${s.id}» senza funzionalità`);
    for (const f of s.funzionalita || []) {
      req(f.id && f.nome && f.valuta, `funzionalità ${f.id || "?"} in «${s.id}»: servono id, nome e valuta (cosa giudicare)`);
      req(!ids.has(f.id), `funzionalità duplicata: ${f.id}`);
      ids.add(f.id);
    }
  }
  req(Array.isArray(casi) && casi.length, "casi.json: nessun caso d'uso");
  const coperte = new Set();
  const idCasi = new Set();
  for (const c of casi || []) {
    req(c.id && c.titolo && c.contesto && c.obiettivo, `caso ${c.id || "?"}: servono id, titolo, contesto e obiettivo`);
    req(!idCasi.has(c.id), `caso duplicato: ${c.id}`);
    idCasi.add(c.id);
    req(Array.isArray(c.funzionalita) && c.funzionalita.length, `caso ${c.id}: nessuna funzionalità da provare`);
    for (const f of c.funzionalita || []) {
      req(ids.has(f), `caso ${c.id}: funzionalità inesistente «${f}»`);
      coperte.add(f);
    }
    for (const d of c.documenti || []) req(fs.existsSync(path.join(dir, "documenti", d)), `caso ${c.id}: documento mancante documenti/${d}`);
    for (const p of c.copione || []) req(AZIONI.includes(p.azione), `caso ${c.id}: azione di copione sconosciuta «${p.azione}»`);
  }
  for (const f of ids) req(coperte.has(f), `funzionalità «${f}» non provata da nessun caso`);
  return problemi;
}
