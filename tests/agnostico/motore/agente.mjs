// Tester dell'utente agnostico MetamIA: la persona che lavora con il prodotto e poi lo giudica.
// Il codice decide passi, tempi, errori tecnici e medie; il modello decide solo cosa farebbe e
// cosa penserebbe un professionista che usa il prodotto per la prima volta.
import { AZIONI } from "./pacchetto.mjs";

const sec = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";

export function promptPersona(prodotto, caso, { oggi, nonDisponibili }) {
  const persona = { ...prodotto.persona, ...(caso.persona || {}) };
  const ambiente = nonDisponibili.length
    ? `\nIn questa prova non sono disponibili: ${nonDisponibili.join(", ")}. Se una funzione risponde con un errore dovuto a questo, annotalo e prosegui: non è un difetto da attribuire al prodotto.`
    : "";
  return `Sei ${persona.nome ? persona.nome + ", " : ""}${persona.ruolo}. ${persona.profilo}
Oggi è ${oggi}. Stai provando per la prima volta ${prodotto.nome}. ${prodotto.presentazione || ""}
Non conosci il sistema: non hai letto manuali e non vedi il codice. Lavori come faresti davvero, con i dati del caso, e giudichi come un professionista del tuo settore che dovrebbe pagarlo e usarlo ogni giorno.

Come lavori:
- A ogni turno vedi lo schermo: indirizzo, testo della pagina e comandi numerati [n]. Scegli UNA azione.
- Ti muovi con menu, pulsanti e link come un utente. "vai" solo per tornare a un indirizzo che hai già visto.
- Se qualcosa non funziona prova un'alternativa ragionevole, ma non insistere più di 2-3 volte sulla stessa cosa: annota e vai avanti.
- Se il sistema sta elaborando (richieste in corso, "sto pensando", caricamento) usa "attendi".
- Scrivi in "osservazione" ciò che noteresti davvero: dati o calcoli sbagliati o incoerenti, errori, lentezza, passaggi confusi, cose che ti fanno risparmiare tempo. Sii concreto: cifre, nomi, messaggi.
- Controlla i numeri e le affermazioni con le tue competenze e con i dati del caso.
- Il caso è il tuo lavoro vero: portalo a termine con i dati che hai. Se un dato del caso ti sembra incompleto, fai l'ipotesi più ragionevole, annotala e prosegui.
- I nomi che finiscono con un numero lungo (es. «Bianchi 2612111239») sono codici della prova per distinguere i dati: trattali come nomi normali.
- Le voci molto lunghe di elenchi e menu ti arrivano accorciate dallo strumento che ti descrive lo schermo: non è un difetto del prodotto; per sceglierne una basta scriverne l'inizio.
- Usa "fine" quando hai raggiunto l'obiettivo, o quando il prodotto ti impedisce davvero di andare avanti dopo aver provato le alternative.${ambiente}

Rispondi SOLO con un oggetto JSON: {"pensiero": "massimo due frasi", "osservazione": "facoltativa", "azione": {...}}
Azioni possibili:
{"azione":"clicca","id":n}
{"azione":"scrivi","id":n,"testo":"...","invio":false}   (invio:true preme Invio dopo aver scritto)
{"azione":"seleziona","id":n,"valore":"testo dell'opzione"}
{"azione":"carica","id":n,"file":"nome del documento"}   (il comando del caricamento o il campo file)
{"azione":"tasto","tasto":"Escape"}
{"azione":"vai","percorso":"/indirizzo-già-visto"}
{"azione":"scorri","direzione":"giu"}   (o "su")
{"azione":"attendi","secondi":10}
{"azione":"indietro"}
{"azione":"fine","esito":"riuscito|parziale|fallito","sintesi":"cosa hai ottenuto"}`;
}

function testoCaso(caso) {
  return [
    `CASO ${caso.id}: ${caso.titolo}`,
    `Contesto: ${caso.contesto}`,
    `Obiettivo: ${caso.obiettivo}`,
    caso.dati ? `Dati che hai: ${typeof caso.dati === "string" ? caso.dati : JSON.stringify(caso.dati)}` : "",
    caso.documenti?.length ? `Documenti che puoi caricare: ${caso.documenti.join(", ")}` : "",
  ].filter(Boolean).join("\n");
}

function vocePasso(p) {
  const a = p.azione;
  const cosa = a.azione === "scrivi" ? `scrivi in [${a.id}] «${String(a.testo).slice(0, 60)}»${a.invio ? " + Invio" : ""}`
    : a.azione === "clicca" ? `clicca [${a.id}]${p.bersaglio ? " «" + p.bersaglio + "»" : ""}`
    : a.azione === "carica" ? `carica ${a.file} in [${a.id}]`
    : a.azione === "vai" ? `vai a ${a.percorso}`
    : a.azione === "seleziona" ? `seleziona «${a.valore}» in [${a.id}]`
    : a.azione === "attendi" ? `attendi ${a.secondi || 5} s`
    : a.azione === "tasto" ? `tasto ${a.tasto}` : a.azione;
  const esito = p.esito ? (p.esito.ok ? `ok in ${sec(p.esito.ms)}${p.esito.attesa >= 5000 ? " (lento)" : ""}` : `NON riuscita: ${p.esito.esito}`) : "";
  return `${p.n}. [${p.indirizzo}] ${cosa}${esito ? " → " + esito : ""}${p.osservazione ? " · nota: " + p.osservazione : ""}`;
}

function testoSchermo(o) {
  const comandi = o.comandi.map((c) => {
    let s = `[${c.n}] ${c.tipo} «${c.testo}»${c.riga ? ` (riga «${c.riga}»)` : ""}`;
    if (c.valore !== undefined) s += ` valore=«${c.valore}»`;
    if (c.suggerimento) s += ` (${c.suggerimento})`;
    if (c.opzioni) s += ` opzioni: ${c.opzioni.join(" | ")}`;
    if (c.selezionato) s += " [selezionato]";
    if (c.disattivo) s += " [disattivo]";
    if (c.fuoriVista) s += " (più in basso)";
    return s;
  });
  return [
    `Indirizzo: ${o.indirizzo}   Titolo: ${o.titolo}`,
    o.richiesteInCorso ? `Il sistema sta ancora caricando (${o.richiesteInCorso} richieste in corso).` : "",
    o.avviso ? `Messaggio del browser: ${o.avviso}` : "",
    o.scaricato ? `File scaricato: ${o.scaricato}` : "",
    o.problemi.length ? `Errori tecnici visti dal browser: ${o.problemi.map((p) => p.testo).join(" ; ")}` : "",
    "TESTO DELLA PAGINA:", o.testo || "(vuota)",
    "COMANDI:", ...comandi,
    o.altriComandi ? `(altri ${o.altriComandi} comandi non elencati: scorri)` : "",
  ].filter(Boolean).join("\n");
}

/** Esegue un caso d'uso: la persona lavora finché raggiunge l'obiettivo, si blocca o finisce i passi. */
export async function eseguiCaso({ browser, cervello, prodotto, caso, opzioni, log }) {
  const sistema = promptPersona(prodotto, caso, opzioni);
  const passi = [];
  const t0 = Date.now();
  let fine = null, falliteDiFila = 0;
  await browser.vai(caso.inizio || prodotto.inizio || "/");
  for (let n = 1; n <= opzioni.maxPassi; n++) {
    const oss = await browser.osserva();
    if (opzioni.schermate) await browser.schermata(`${caso.id}-${String(n).padStart(2, "0")}`);
    const diario = passi.slice(-30).map(vocePasso);
    if (passi.length > 30) diario.unshift(`(${passi.length - 30} passi precedenti omessi)`);
    const messaggio = `${testoCaso(caso)}\n\nPasso ${n} di massimo ${opzioni.maxPassi}.\nDIARIO:\n${diario.join("\n") || "(appena entrato)"}\n\nSCHERMO ATTUALE\n${testoSchermo(oss)}`;
    let risposta;
    try {
      risposta = await cervello.chiediJson({ sistema, messaggio, scopo: "azione", caso, passo: n - 1 });
    } catch (e) {
      fine = { esito: "interrotto", sintesi: `il modello non ha risposto: ${e.message}`, guastoCervello: true };
      break;
    }
    const azione = risposta.azione || {};
    const voce = { n, indirizzo: oss.indirizzo, pensiero: risposta.pensiero || "", osservazione: risposta.osservazione || "", azione, problemi: oss.problemi };
    if (azione.id) voce.bersaglio = oss.comandi.find((c) => c.n === Number(azione.id))?.testo;
    passi.push(voce);
    if (!AZIONI.includes(azione.azione)) { voce.esito = { ok: false, esito: `azione non valida «${azione.azione}»`, ms: 0 }; continue; }
    if (azione.azione === "fine") { fine = { esito: azione.esito || "parziale", sintesi: azione.sintesi || "" }; break; }
    voce.esito = await browser.esegui(azione);
    log?.(`  ${vocePasso(voce)}`);
    falliteDiFila = voce.esito.ok ? 0 : falliteDiFila + 1;
    if (falliteDiFila >= 6) { fine = { esito: "bloccato", sintesi: "sei azioni di fila non riuscite" }; break; }
  }
  const finale = await browser.osserva();
  if (opzioni.schermate) await browser.schermata(`${caso.id}-fine`);
  return {
    caso: caso.id, titolo: caso.titolo, passi, finale: { indirizzo: finale.indirizzo, testo: finale.testo.slice(0, 2500), problemi: finale.problemi },
    fine: fine || { esito: "passi finiti", sintesi: `raggiunto il massimo di ${opzioni.maxPassi} passi` },
    durata: Date.now() - t0,
  };
}

/** La persona vota da 1 a 10 le funzionalità che il caso doveva provare, con motivo e prova. */
export async function valutaCaso({ cervello, prodotto, caso, svolgimento, funzionalita, opzioni }) {
  const daValutare = caso.funzionalita.filter((id) => !(funzionalita.get(id).richiede || []).some((r) => opzioni.nonDisponibili.includes(r)));
  const elenco = daValutare.map((id) => { const f = funzionalita.get(id); return `- ${id}: ${f.nome} — valuta: ${f.valuta}`; }).join("\n");
  const tecnici = svolgimento.passi.flatMap((p) => p.problemi.map((x) => `passo ${p.n}: ${x.testo}`)).slice(0, 25);
  const lenti = svolgimento.passi.filter((p) => p.esito?.attesa >= 5000).map((p) => `passo ${p.n}: ${sec(p.esito.attesa)}`);
  const sistema = promptPersona(prodotto, caso, opzioni).split("\nCome lavori:")[0] +
    `\nHai appena finito di lavorare a un caso reale con il prodotto. Ora dai il tuo giudizio professionale, onesto e severo come chi deve pagarlo e fidarsi dei risultati.
Scala: 1-3 inutilizzabile o sbagliata; 4-5 insufficiente; 6 sufficiente ma con difetti evidenti; 7 buona; 8 molto buona; 9 eccellente; 10 non migliorabile.
Se hai raggiunto una funzionalità e non funziona (errore, pagina vuota, risultato sbagliato) il voto è basso (1-3), non null.
Se l'hai cercata e non l'hai trovata, il voto è basso e il motivo lo dice: un utente che non la trova non la può usare.
Metti voto null solo se non sei proprio arrivato a provarla (il caso si è chiuso prima per altri motivi) e spiega perché.
Rispondi SOLO con JSON: {"valutazioni":[{"funzionalita":"id","voto":numero o null,"motivo":"concreto, con cifre e messaggi visti","prova":"passi n, m"}],"bene":["..."],"male":["..."],"difetti":[{"descrizione":"...","passo":n,"gravita":"alta|media|bassa"}]}`;
  const messaggio = [
    testoCaso(caso),
    `\nCOME È ANDATA (${svolgimento.passi.length} passi, ${sec(svolgimento.durata)}; esito: ${svolgimento.fine.esito} — ${svolgimento.fine.sintesi}):`,
    ...svolgimento.passi.map(vocePasso),
    tecnici.length ? `\nErrori tecnici registrati dal browser:\n${tecnici.join("\n")}` : "",
    lenti.length ? `\nAttese oltre 5 secondi: ${lenti.join(", ")}` : "",
    `\nULTIMO SCHERMO (${svolgimento.finale.indirizzo}):\n${svolgimento.finale.testo}`,
    `\nFUNZIONALITÀ DA VALUTARE:\n${elenco}`,
  ].filter(Boolean).join("\n");
  const r = daValutare.length
    ? await cervello.chiediJson({ sistema, messaggio, scopo: "valutazione", caso, passo: svolgimento.passi.length, funzionalita: daValutare })
    : { valutazioni: [], bene: [], male: [], difetti: [] };
  const valutazioni = caso.funzionalita.map((id) => {
    if (!daValutare.includes(id)) return { funzionalita: id, voto: null, motivo: "non valutabile in questo ambiente", ambiente: true };
    const v = (r.valutazioni || []).find((x) => x.funzionalita === id) || { voto: null, motivo: "la persona non l'ha valutata" };
    const voto = v.voto === null || v.voto === undefined || v.voto === "" ? null : Math.max(1, Math.min(10, Number(v.voto)));
    return { funzionalita: id, voto: Number.isFinite(voto) ? voto : null, motivo: v.motivo || "", prova: v.prova || "" };
  });
  return { valutazioni, bene: r.bene || [], male: r.male || [], difetti: r.difetti || [] };
}

/** Giudizio complessivo della persona, a partire dai voti già calcolati dal codice. */
export async function giudizioFinale({ cervello, prodotto, quadro, risultati, opzioni }) {
  const sistema = promptPersona(prodotto, {}, opzioni).split("\nCome lavori:")[0] +
    `\nHai finito tutti i casi di prova. Scrivi il tuo giudizio complessivo da professionista (5-8 frasi: per cosa lo useresti domani, cosa ti impedisce di affidarti, cosa ti ha sorpreso) e le 5 priorità di miglioramento in ordine di importanza per il tuo lavoro.
Rispondi SOLO con JSON: {"giudizio":"...","priorita":["...","..."]}`;
  const righe = quadro.sezioni.map((s) => `${s.nome}: ${s.voto ?? "n.v."} — ` + s.funzionalita.map((f) => `${f.nome} ${f.voto ?? "n.v."}`).join(", "));
  const messaggio = [
    `VOTI (media dei casi):\n${righe.join("\n")}\nVoto complessivo: ${quadro.voto ?? "n.v."}`,
    "\nCOSA HAI NOTATO NEI CASI:",
    ...risultati.map((r) => `${r.caso} (${r.fine.esito}) — bene: ${r.valutazione.bene.join("; ")} — male: ${r.valutazione.male.join("; ")}`),
  ].join("\n");
  try {
    return await cervello.chiediJson({ sistema, messaggio, scopo: "giudizio" });
  } catch (e) {
    return { giudizio: `(giudizio non disponibile: ${e.message})`, priorita: [] };
  }
}
