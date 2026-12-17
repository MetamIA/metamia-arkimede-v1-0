"use client";
// Accesso (SEC-01): email e password vanno al BFF (/api/auth/accesso), che tiene i token in cookie httpOnly.
import { useState, type FormEvent } from "react";
import Image from "next/image";
import { LogIn } from "lucide-react";

/** Dopo l'accesso si torna solo a percorsi interni («/...», mai «//...» né URL assoluti). */
function destinazione(): string {
  const da = new URLSearchParams(window.location.search).get("da") || "/";
  return da.startsWith("/") && !da.startsWith("//") && !da.startsWith("/\\") ? da : "/";
}

export default function Accesso() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errore, setErrore] = useState("");
  const [attesa, setAttesa] = useState(false);

  async function entra(e: FormEvent) {
    e.preventDefault();
    setAttesa(true);
    setErrore("");
    const r = await fetch("/api/auth/accesso", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).catch(() => null);
    if (r?.ok) {
      window.location.assign(destinazione());
      return;
    }
    const dati = await r?.json().catch(() => null);
    setErrore(dati?.detail || "accesso non riuscito");
    setAttesa(false);
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <form onSubmit={entra} className="w-full max-w-sm space-y-5 rounded-2xl border border-border/50 bg-[rgba(25,29,48,0.9)] backdrop-blur-xl p-8 shadow-xl">
        <div className="flex flex-col items-center gap-3">
          <Image src="/images/metamia-logo.png" alt="MetamIA" width={140} height={84} style={{ width: 140, height: "auto" }} priority />
          <h1 className="text-xl font-semibold">Accedi ad ARKimede</h1>
        </div>
        <label className="block space-y-1">
          <span className="text-sm text-muted-foreground">Email</span>
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-border bg-input/30 px-3 py-2 text-sm outline-none focus:border-primary" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-muted-foreground">Password</span>
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-border bg-input/30 px-3 py-2 text-sm outline-none focus:border-primary" />
        </label>
        {errore && <p role="alert" className="text-sm text-red-400">{errore}</p>}
        <button type="submit" disabled={attesa}
          className="w-full flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium bg-linear-to-r from-primary to-accent text-white disabled:opacity-60">
          <LogIn size={16} /> {attesa ? "Accesso in corso…" : "Accedi"}
        </button>
      </form>
    </main>
  );
}
