// Accesso con email e password: il BFF chiede i token a Supabase Auth e li salva in cookie httpOnly.
import { NextResponse, type NextRequest } from "next/server";
import { autenticazioneAttiva, chiamaAuth, origineAmmessa, salvaToken, type Token } from "@/lib/sessione";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!autenticazioneAttiva()) return NextResponse.json({ detail: "accesso non richiesto: modalità locale" }, { status: 404 });
  if (!origineAmmessa(req)) return NextResponse.json({ detail: "origine non ammessa" }, { status: 403 });
  const dati = await req.json().catch(() => null);
  const email = typeof dati?.email === "string" ? dati.email.trim() : "";
  const password = typeof dati?.password === "string" ? dati.password : "";
  if (!email || !password || email.length > 320 || password.length > 200) {
    return NextResponse.json({ detail: "email e password obbligatorie" }, { status: 400 });
  }
  const r = await chiamaAuth("/token?grant_type=password", { email, password }).catch(() => null);
  if (!r) return NextResponse.json({ detail: "servizio di accesso non raggiungibile" }, { status: 502 });
  if (r.status === 429) return NextResponse.json({ detail: "troppi tentativi, riprova tra poco" }, { status: 429 });
  if (!r.ok) return NextResponse.json({ detail: "credenziali non valide" }, { status: 401 });
  const t = (await r.json()) as Token & { user?: { email?: string } };
  const risposta = NextResponse.json({ email: t.user?.email ?? email });
  salvaToken(req, risposta, t);
  return risposta;
}
