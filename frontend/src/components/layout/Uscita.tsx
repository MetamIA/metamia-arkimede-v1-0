"use client";
// Pulsante «Esci» e utente collegato: compare solo con l'autenticazione attiva (in modalità locale non c'è login).
import { fetchApi } from "@/lib/rete";
import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Uscita({ compatto = false, className }: { compatto?: boolean; className?: string }) {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    fetchApi("/api/auth/sessione").then((r) => (r.ok ? r.json() : null)).then((d) => setEmail(d?.modalita === "jwt" ? d.email : null)).catch(() => {});
  }, []);

  if (!email) return null;
  async function esci() {
    await fetch("/api/auth/uscita", { method: "POST" }).catch(() => null);
    // navigazione completa voluta: dopo l'uscita non deve restare in memoria nessun dato della sessione
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }
  return (
    <button onClick={esci} title={`Esci (${email})`}
      className={cn("flex items-center gap-3 px-4 py-3 rounded-xl text-muted-foreground hover:bg-accent/40 hover:text-foreground transition-all w-full", className)}>
      <LogOut size={20} className="shrink-0" />
      {!compatto && <span className="text-sm truncate">Esci · {email}</span>}
    </button>
  );
}
