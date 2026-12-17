// Client delle API del backend, sempre attraverso il BFF (/api/*). Con la sessione scaduta o assente (401,
// SEC-01) torna al login e poi a questa pagina. Le pagine storiche usano ancora fetch diretto: le nuove passano da qui.

export class ErroreApi extends Error {
  constructor(public stato: number, messaggio: string) {
    super(messaggio);
  }
}

export async function chiama<T>(percorso: string, init?: RequestInit): Promise<T> {
  const r = await fetch(percorso, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  if (r.status === 401 && typeof window !== "undefined") {
    window.location.assign(`/login?da=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }
  if (!r.ok) {
    const dati = await r.json().catch(() => null);
    throw new ErroreApi(r.status, typeof dati?.detail === "string" ? dati.detail : `errore ${r.status}`);
  }
  return r.json() as Promise<T>;
}

// ── Grafo del metamodello (DB-05) ──────────────────────────────────────────────
export type TipoNodo = "applicazione" | "tecnologia" | "infrastruttura" | "farm" | "macchina" | "capability" | "componente";
export interface Nodo { tipo: TipoNodo; id: number; etichetta: string }
export interface Relazione { relazione: string; verso: "uscente" | "entrante"; nodo: Nodo }
export interface NodoRaggiunto extends Nodo { distanza: number; via: string; percorso: string[] }
export type Direzione = "impatto" | "dipendenze";
export interface Impatto { nodo: Nodo; direzione: Direzione; salti: number; nodi: NodoRaggiunto[] }
export interface RiferimentoNonRisolto { da: Nodo; campo: string; nome: string }

export const grafo = {
  nodi: (q = "", tipo?: TipoNodo) =>
    chiama<Nodo[]>(`/api/grafo/nodi?${new URLSearchParams({ q, ...(tipo ? { tipo } : {}) })}`),
  scheda: (n: Pick<Nodo, "tipo" | "id">) => chiama<{ nodo: Nodo; relazioni: Relazione[] }>(`/api/grafo/${n.tipo}/${n.id}`),
  impatto: (n: Pick<Nodo, "tipo" | "id">, direzione: Direzione, salti = 3) =>
    chiama<Impatto>(`/api/grafo/${n.tipo}/${n.id}/impatto?${new URLSearchParams({ direzione, salti: String(salti) })}`),
  nonRisolti: () => chiama<RiferimentoNonRisolto[]>("/api/grafo/non-risolti"),
};
