// Uscita: revoca la sessione presso Supabase Auth (tutti i token di rinnovo di questa sessione) e cancella i cookie.
import { NextResponse, type NextRequest } from "next/server";
import { autenticazioneAttiva, cancellaToken, chiamaAuth, origineAmmessa, tokenValido } from "@/lib/sessione";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!origineAmmessa(req)) return NextResponse.json({ detail: "origine non ammessa" }, { status: 403 });
  if (autenticazioneAttiva()) {
    const { token } = await tokenValido(req);
    if (token) await chiamaAuth("/logout", {}, token).catch(() => null);
  }
  const risposta = NextResponse.json({ uscito: true });
  cancellaToken(req, risposta);
  return risposta;
}
