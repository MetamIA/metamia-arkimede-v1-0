"use client";
// Analisi d'impatto (DB-05): chi dipende da un elemento dell'inventario, e da che cosa dipende, anche
// indirettamente. Il calcolo è nel backend (WITH RECURSIVE sulle viste nodi/archi): qui solo ricerca e lettura.
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Loader2, Network, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { grafo, type Direzione, type Impatto, type Nodo, type Relazione, type RiferimentoNonRisolto, type TipoNodo } from "@/lib/api";

const TIPI: { valore: TipoNodo | ""; nome: string }[] = [
  { valore: "", nome: "Tutti" },
  { valore: "applicazione", nome: "Applicazioni" },
  { valore: "tecnologia", nome: "Tecnologie" },
  { valore: "infrastruttura", nome: "Infrastrutture" },
  { valore: "farm", nome: "Farm" },
  { valore: "macchina", nome: "Macchine" },
  { valore: "capability", nome: "Capability" },
];

const RELAZIONI: Record<string, string> = {
  usa: "usa", parte_di: "fa parte di", ospita: "ospita", in: "è nella farm", supporta: "supporta", interagisce: "interagisce con",
};

function Etichetta({ tipo }: { tipo: TipoNodo }) {
  return (
    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded border shrink-0"
      style={{ borderColor: "var(--ink-line)", color: "var(--mist)" }}>{tipo}</span>
  );
}

export default function PaginaImpatto() {
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState<TipoNodo | "">("");
  const [nodi, setNodi] = useState<Nodo[]>([]);
  const [scelto, setScelto] = useState<Nodo | null>(null);
  const [direzione, setDirezione] = useState<Direzione>("impatto");
  const [salti, setSalti] = useState(3);
  const [esito, setEsito] = useState<Impatto | null>(null);
  const [relazioni, setRelazioni] = useState<Relazione[]>([]);
  const [nonRisolti, setNonRisolti] = useState<RiferimentoNonRisolto[]>([]);
  const [attesa, setAttesa] = useState(false);
  const [errore, setErrore] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      grafo.nodi(q, tipo || undefined).then(setNodi).catch((e: Error) => setErrore(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q, tipo]);

  useEffect(() => {
    grafo.nonRisolti().then(setNonRisolti).catch(() => setNonRisolti([]));
  }, []);

  useEffect(() => {
    if (!scelto) return;
    let attivo = true;
    setAttesa(true);
    setErrore("");
    Promise.all([grafo.impatto(scelto, direzione, salti), grafo.scheda(scelto)])
      .then(([i, s]) => { if (attivo) { setEsito(i); setRelazioni(s.relazioni); } })
      .catch((e: Error) => { if (attivo) setErrore(e.message); })
      .finally(() => { if (attivo) setAttesa(false); });
    return () => { attivo = false; };
  }, [scelto, direzione, salti]);

  const perDistanza = useMemo(() => {
    const gruppi = new Map<number, Impatto["nodi"]>();
    for (const n of esito?.nodi ?? []) gruppi.set(n.distanza, [...(gruppi.get(n.distanza) ?? []), n]);
    return [...gruppi.entries()].sort((a, b) => a[0] - b[0]);
  }, [esito]);

  return (
    <main className="min-h-full" style={{ color: "var(--white)" }}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
        <div className="mb-6 flex items-center gap-3">
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, rgba(91,55,227,0.2), rgba(34,211,238,0.1))", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Network size={18} style={{ color: "var(--violet-bright)" }} />
          </div>
          <div>
            <h1 className="text-xl font-bold" style={{ fontFamily: "var(--font-grotesk), sans-serif" }}>Analisi d&apos;impatto</h1>
            <p className="text-sm" style={{ color: "var(--mist)" }}>
              Scegli un elemento: vedi chi ne dipende (impatto di un cambiamento o di un guasto) o da che cosa dipende.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <section className="rounded-xl p-3 space-y-3" style={{ background: "var(--ink-panel)", border: "1px solid var(--ink-line)" }}>
            <label className="relative block">
              <span className="sr-only">Cerca un elemento</span>
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--mist)" }} />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca per nome…" className="pl-8" />
            </label>
            <div className="flex flex-wrap gap-1">
              {TIPI.map((t) => (
                <button key={t.valore} onClick={() => setTipo(t.valore)}
                  className="text-xs px-2 py-1 rounded-md border transition-colors"
                  style={{ borderColor: "var(--ink-line)", background: tipo === t.valore ? "rgba(91,55,227,0.25)" : "transparent" }}>
                  {t.nome}
                </button>
              ))}
            </div>
            <ul className="max-h-[60vh] overflow-auto space-y-1">
              {nodi.map((n) => (
                <li key={`${n.tipo}:${n.id}`}>
                  <button onClick={() => setScelto(n)}
                    className="w-full text-left text-sm px-2 py-1.5 rounded-md flex items-center gap-2"
                    style={{ background: scelto?.tipo === n.tipo && scelto.id === n.id ? "rgba(91,55,227,0.2)" : "transparent" }}>
                    <Etichetta tipo={n.tipo} />
                    <span className="truncate">{n.etichetta}</span>
                  </button>
                </li>
              ))}
              {nodi.length === 0 && <li className="text-sm px-2 py-1.5" style={{ color: "var(--mist)" }}>Nessun elemento trovato.</li>}
            </ul>
          </section>

          <section className="rounded-xl p-4 space-y-4" style={{ background: "var(--ink-panel)", border: "1px solid var(--ink-line)" }}>
            {!scelto && <p className="text-sm" style={{ color: "var(--mist)" }}>Nessun elemento scelto.</p>}
            {scelto && (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <Etichetta tipo={scelto.tipo} />
                  <h2 className="text-lg font-semibold mr-auto">{scelto.etichetta}</h2>
                  <div className="flex rounded-md border overflow-hidden" style={{ borderColor: "var(--ink-line)" }}>
                    {(["impatto", "dipendenze"] as Direzione[]).map((d) => (
                      <button key={d} onClick={() => setDirezione(d)} className="text-xs px-3 py-1.5 flex items-center gap-1"
                        style={{ background: direzione === d ? "rgba(91,55,227,0.3)" : "transparent" }}>
                        {d === "impatto" ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                        {d === "impatto" ? "Chi ne dipende" : "Da che cosa dipende"}
                      </button>
                    ))}
                  </div>
                  <label className="text-xs flex items-center gap-1" style={{ color: "var(--mist)" }}>
                    Livelli
                    <select value={salti} onChange={(e) => setSalti(Number(e.target.value))}
                      className="rounded-md border bg-transparent px-1.5 py-1" style={{ borderColor: "var(--ink-line)" }}>
                      {[1, 2, 3, 4, 5, 6].map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                </div>

                {errore && <p role="alert" className="text-sm text-red-400">{errore}</p>}
                {attesa && <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--violet)" }} />}

                {!attesa && esito && (
                  <div className="space-y-3">
                    <p className="text-sm">
                      <strong>{esito.nodi.length}</strong> elementi {direzione === "impatto" ? "dipendono" : "sono necessari"}
                      {" "}entro {esito.salti} {esito.salti === 1 ? "livello" : "livelli"}.
                    </p>
                    {perDistanza.map(([distanza, gruppo]) => (
                      <div key={distanza}>
                        <h3 className="text-xs uppercase tracking-wide mb-1" style={{ color: "var(--mist)" }}>
                          {distanza === 1 ? "Diretti" : `Livello ${distanza}`} · {gruppo.length}
                        </h3>
                        <ul className="space-y-1">
                          {gruppo.map((n) => (
                            <li key={`${n.tipo}:${n.id}`} className="text-sm flex items-center gap-2 px-2 py-1 rounded-md"
                              style={{ border: "1px solid var(--ink-line)" }}>
                              <Etichetta tipo={n.tipo} />
                              <button className="font-medium hover:underline" onClick={() => setScelto(n)}>{n.etichetta}</button>
                              <span className="text-xs truncate ml-auto" style={{ color: "var(--mist)" }} title={n.percorso.join(" → ")}>
                                {RELAZIONI[n.via] ?? n.via} · {n.percorso.join(" → ")}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {!attesa && relazioni.length > 0 && (
                  <div>
                    <h3 className="text-xs uppercase tracking-wide mb-1" style={{ color: "var(--mist)" }}>Relazioni dirette</h3>
                    <ul className="text-sm space-y-0.5">
                      {relazioni.map((r, i) => (
                        <li key={i}>
                          {r.verso === "uscente"
                            ? <>{scelto.etichetta} <em>{RELAZIONI[r.relazione] ?? r.relazione}</em> {r.nodo.etichetta}</>
                            : <>{r.nodo.etichetta} <em>{RELAZIONI[r.relazione] ?? r.relazione}</em> {scelto.etichetta}</>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {nonRisolti.length > 0 && (
          <details className="mt-4 rounded-xl p-3" style={{ background: "var(--ink-panel)", border: "1px solid var(--ink-line)" }}>
            <summary className="text-sm cursor-pointer flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-400" />
              {nonRisolti.length} nomi nei campi di relazione non corrispondono a nessun elemento: correggili per completare il grafo
            </summary>
            <ul className="mt-2 text-sm space-y-0.5 max-h-64 overflow-auto">
              {nonRisolti.map((r, i) => (
                <li key={i}><Etichetta tipo={r.da.tipo} /> {r.da.etichetta} · {r.campo}: <strong>{r.nome}</strong></li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </main>
  );
}
