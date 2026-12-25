// Chi è collegato: modalità (locale | jwt) ed email, per l'interfaccia. I token restano nei cookie httpOnly.
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_URL, autenticazioneAttiva, concludiSessione, tokenValido } from "@/lib/sessione";

export const dynamic = "force-dynamic";

const leggiUtente = (token: string) =>
  fetch(`${AUTH_URL}/user`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => null);

export async function GET(req: NextRequest) {
  if (!autenticazioneAttiva()) return NextResponse.json({ modalita: "locale" });
  let sessione = await tokenValido(req);
  let r = sessione.token ? await leggiUtente(sessione.token) : null;
  // token non scaduto ma rifiutato (sessione revocata, chiavi rigenerate): decide il rinnovo
  if (r && [401, 403].includes(r.status) && !sessione.nuovi) {
    sessione = await tokenValido(req, true);
    r = sessione.token ? await leggiUtente(sessione.token) : null;
  }
  if (!r?.ok) {
    const detail = sessione.scaduta ? "sessione assente o scaduta" : "servizio di accesso non raggiungibile";
    return concludiSessione(req, NextResponse.json({ modalita: "jwt", detail }, { status: sessione.scaduta ? 401 : 502 }), sessione);
  }
  const u = await r.json();
  return concludiSessione(req, NextResponse.json({ modalita: "jwt", email: u.email ?? null }), sessione);
}
