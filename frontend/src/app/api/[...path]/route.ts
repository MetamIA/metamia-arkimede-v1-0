// BFF (BFF-01): unico proxy dal browser al backend FastAPI. Nessuna logica di dominio (BFF-02):
// inoltra metodo, percorso, query, corpo e le intestazioni utili; la risposta in streaming della chat passa
// senza buffering. Il backend non è esposto fuori dal compose: il browser parla solo con Next.js.
// Con l'autenticazione attiva (AUTH_URL) aggiunge il token della sessione (cookie httpOnly, src/lib/sessione.ts),
// lo rinnova quando scade e rifiuta le richieste di scrittura che arrivano da un'altra origine.
import type { NextRequest } from "next/server";
import { autenticazioneAttiva, concludiSessione, credenzialiRifiutate, origineAmmessa, tokenValido, type Sessione } from "@/lib/sessione";

export const dynamic = "force-dynamic";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const IN_AVANTI = ["authorization", "content-type", "accept", "x-forwarded-for", "last-event-id"];
const INDIETRO_ESCLUSE = new Set(["connection", "keep-alive", "transfer-encoding", "content-encoding", "content-length"]);

async function inoltra(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!origineAmmessa(req)) return Response.json({ detail: "origine non ammessa" }, { status: 403 });
  let sessione: Sessione = {};
  const url = `${BACKEND_URL}/api/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const intestazioni = new Headers();
  for (const k of IN_AVANTI) {
    const v = req.headers.get(k);
    if (v) intestazioni.set(k, v);
  }
  if (autenticazioneAttiva() && !intestazioni.has("authorization")) {
    sessione = await tokenValido(req);
    if (sessione.token) intestazioni.set("authorization", `Bearer ${sessione.token}`);
  }
  const conCorpo = !["GET", "HEAD"].includes(req.method);
  let risposta: Response;
  try {
    risposta = await fetch(url, {
      method: req.method,
      headers: intestazioni,
      body: conCorpo ? req.body : undefined,
      // @ts-expect-error: duplex è richiesto da Node per inoltrare un corpo in streaming
      duplex: conCorpo ? "half" : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: req.signal,
    });
  } catch {
    return Response.json({ detail: "backend non raggiungibile" }, { status: 502 });
  }
  const uscita = new Headers();
  risposta.headers.forEach((v, k) => {
    if (!INDIETRO_ESCLUSE.has(k)) uscita.set(k, v);
  });
  if ((risposta.headers.get("content-type") || "").startsWith("text/event-stream")) {
    uscita.set("Cache-Control", "no-cache, no-transform");
    uscita.set("X-Accel-Buffering", "no");
  }
  // salva i token rinnovati; se la sessione non esiste più cancella i cookie e lo dichiara all'interfaccia
  return concludiSessione(req, new Response(risposta.body, { status: risposta.status, headers: uscita }), sessione, credenzialiRifiutate(risposta));
}

export { inoltra as GET, inoltra as POST, inoltra as PUT, inoltra as PATCH, inoltra as DELETE };
