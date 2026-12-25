// Sessione utente nel BFF (SEC-01). Il browser non vede mai i token: il BFF li tiene in due cookie httpOnly
// (accesso: breve; rinnovo: 30 giorni) e li trasforma in «Authorization: Bearer» verso il backend.
// Solo lato server (route del BFF e proxy): legge cookie e variabili non pubbliche.
// Con AUTH_URL vuota l'app è in modalità locale: niente login, il backend usa l'utente «locale».
import type { NextRequest, NextResponse } from "next/server";

export const AUTH_URL = (process.env.AUTH_URL || "").replace(/\/$/, "");
export const autenticazioneAttiva = () => AUTH_URL !== "";

const ACCESSO = "mm_sessione";
const RINNOVO = "mm_rinnovo";
const MARGINE_S = 60; // rinnova un minuto prima della scadenza

export type Token = { access_token: string; refresh_token: string; expires_in: number };
/** Esito della lettura della sessione. `scaduta`: non esiste più (cookie assenti o rinnovo rifiutato), serve un nuovo
 *  accesso. Senza `token` né `scaduta` il servizio di accesso è solo irraggiungibile: i cookie restano validi. */
export type Sessione = { token?: string; nuovi?: Token; scaduta?: boolean };

function scadenza(jwt: string): number {
  try {
    const corpo = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    return typeof corpo.exp === "number" ? corpo.exp : 0;
  } catch {
    return 0;
  }
}

function sicuro(req: NextRequest): boolean {
  return (req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "")) === "https";
}

export function salvaToken(req: NextRequest, res: NextResponse | Response, t: Token) {
  const base = `Path=/; HttpOnly; SameSite=Lax${sicuro(req) ? "; Secure" : ""}`;
  res.headers.append("Set-Cookie", `${ACCESSO}=${t.access_token}; Max-Age=${t.expires_in}; ${base}`);
  res.headers.append("Set-Cookie", `${RINNOVO}=${t.refresh_token}; Max-Age=${30 * 24 * 3600}; ${base}`);
}

function cancella(req: NextRequest, res: NextResponse | Response, nomi: string[]) {
  const base = `HttpOnly; SameSite=Lax${sicuro(req) ? "; Secure" : ""}; Max-Age=0`;
  for (const nome of nomi) res.headers.append("Set-Cookie", `${nome}=; Path=/; ${base}`);
}

export const cancellaToken = (req: NextRequest, res: NextResponse | Response) => cancella(req, res, [ACCESSO, RINNOVO]);

export const haSessione = (req: NextRequest) => !!(req.cookies.get(ACCESSO)?.value || req.cookies.get(RINNOVO)?.value);

export async function chiamaAuth(percorso: string, corpo: unknown, bearer?: string): Promise<Response> {
  return fetch(`${AUTH_URL}${percorso}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify(corpo),
    cache: "no-store",
  });
}

// Un solo rinnovo alla volta per token: le richieste parallele di una pagina ne condividono l'esito.
const rinnoviInCorso = new Map<string, Promise<Sessione>>();

async function rinnova(rinnovo: string): Promise<Sessione> {
  const r = await chiamaAuth("/token?grant_type=refresh_token", { refresh_token: rinnovo }).catch(() => null);
  if (r?.ok) {
    const nuovi = (await r.json()) as Token;
    return { token: nuovi.access_token, nuovi };
  }
  // rifiuto definitivo (sessione revocata, database ricreato): 4xx. Rete, 5xx e 429 sono guasti momentanei
  return { scaduta: !!r && r.status >= 400 && r.status < 500 && r.status !== 429 };
}

/** Token valido per questa richiesta, rinnovato se scaduto (o se `forza`). L'esito va chiuso con concludiSessione. */
export async function tokenValido(req: NextRequest, forza = false): Promise<Sessione> {
  const accesso = req.cookies.get(ACCESSO)?.value;
  if (!forza && accesso && scadenza(accesso) - MARGINE_S > Date.now() / 1000) return { token: accesso };
  const rinnovo = req.cookies.get(RINNOVO)?.value;
  if (!rinnovo) return { scaduta: true };
  let corso = rinnoviInCorso.get(rinnovo);
  if (!corso) {
    corso = rinnova(rinnovo).finally(() => rinnoviInCorso.delete(rinnovo));
    rinnoviInCorso.set(rinnovo, corso);
  }
  return corso;
}

/** Allinea i cookie all'esito della sessione; ogni route del BFF la chiama sulla risposta prima di restituirla.
 *  - token rinnovati: li salva;
 *  - sessione scaduta e risposta 401: cancella i cookie (così proxy.ts chiede l'accesso) e lo dichiara con
 *    «x-sessione: scaduta», che fetchApi (src/lib/rete.ts) legge per portare al login. Gli altri 401 (es. un codice
 *    sbagliato) non hanno l'intestazione;
 *  - `rifiutato`, cioè il backend non accetta un token non ancora scaduto (es. chiavi rigenerate): toglie solo il
 *    cookie di accesso, e la richiesta seguente passa dal rinnovo. */
export function concludiSessione<R extends NextResponse | Response>(req: NextRequest, res: R, s: Sessione, rifiutato = false): R {
  if (s.nuovi) salvaToken(req, res, s.nuovi);
  else if (s.scaduta && res.status === 401) {
    cancellaToken(req, res);
    res.headers.set("x-sessione", "scaduta");
  } else if (s.token && rifiutato) cancella(req, res, [ACCESSO]);
  return res;
}

/** Il backend rifiuta le credenziali della richiesta (RFC 6750), non un dato inserito dall'utente. */
export const credenzialiRifiutate = (r: Response) => r.status === 401 && /^bearer/i.test(r.headers.get("www-authenticate") || "");

/** Le richieste che cambiano dati devono venire da questa stessa origine (difesa CSRF oltre a SameSite=Lax). */
export function origineAmmessa(req: NextRequest): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  const origine = req.headers.get("origin");
  if (!origine) return true; // client non browser (script, test): nessun cookie di terze parti in gioco
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origine).host === host;
  } catch {
    return false;
  }
}
