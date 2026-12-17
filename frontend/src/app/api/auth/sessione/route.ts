// Chi è collegato: modalità (locale | jwt) ed email, per l'interfaccia. I token restano nei cookie httpOnly.
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_URL, autenticazioneAttiva, salvaToken, tokenValido } from "@/lib/sessione";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!autenticazioneAttiva()) return NextResponse.json({ modalita: "locale" });
  const { token, nuovi } = await tokenValido(req);
  if (!token) return NextResponse.json({ modalita: "jwt", detail: "sessione assente o scaduta" }, { status: 401 });
  const r = await fetch(`${AUTH_URL}/user`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => null);
  if (!r?.ok) return NextResponse.json({ modalita: "jwt", detail: "sessione non valida" }, { status: 401 });
  const u = await r.json();
  const risposta = NextResponse.json({ modalita: "jwt", email: u.email ?? null });
  if (nuovi) salvaToken(req, risposta, nuovi);
  return risposta;
}
