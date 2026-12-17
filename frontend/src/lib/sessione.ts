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

export function cancellaToken(req: NextRequest, res: NextResponse | Response) {
  const base = `HttpOnly; SameSite=Lax${sicuro(req) ? "; Secure" : ""}; Max-Age=0`;
  res.headers.append("Set-Cookie", `${ACCESSO}=; Path=/; ${base}`);
  res.headers.append("Set-Cookie", `${RINNOVO}=; Path=/; ${base}`);
}

export const haSessione = (req: NextRequest) => !!(req.cookies.get(ACCESSO)?.value || req.cookies.get(RINNOVO)?.value);

export async function chiamaAuth(percorso: string, corpo: unknown, bearer?: string): Promise<Response> {
  return fetch(`${AUTH_URL}${percorso}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: JSON.stringify(corpo),
    cache: "no-store",
  });
}

/** Token valido per questa richiesta, rinnovato se scaduto; `nuovi` va salvato nella risposta con salvaToken. */
export async function tokenValido(req: NextRequest): Promise<{ token?: string; nuovi?: Token }> {
  const accesso = req.cookies.get(ACCESSO)?.value;
  if (accesso && scadenza(accesso) - MARGINE_S > Date.now() / 1000) return { token: accesso };
  const rinnovo = req.cookies.get(RINNOVO)?.value;
  if (!rinnovo) return {};
  const r = await chiamaAuth("/token?grant_type=refresh_token", { refresh_token: rinnovo }).catch(() => null);
  if (!r?.ok) return {};
  const nuovi = (await r.json()) as Token;
  return { token: nuovi.access_token, nuovi };
}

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
