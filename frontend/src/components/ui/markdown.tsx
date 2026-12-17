"use client";
// Markdown delle risposte AI (stesso componente di planneRINO, FE-19): react-markdown + GFM (tabelle, elenchi)
// + a capo singoli. Nessun HTML grezzo: react-markdown non interpreta HTML incorporato, il testo del modello resta testo.
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

const titolo = "font-semibold text-[var(--white)] mt-2 first:mt-0";

const STILI: Components = {
  h1: ({ children }) => <p className={cn(titolo, "text-[15px]")}>{children}</p>,
  h2: ({ children }) => <p className={cn(titolo, "text-[15px]")}>{children}</p>,
  h3: ({ children }) => <p className={titolo}>{children}</p>,
  p: ({ children }) => <p className="m-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-[var(--white)]">{children}</strong>,
  ul: ({ children }) => <ul className="space-y-1 pl-4 list-disc marker:text-[var(--mist-dim)]">{children}</ul>,
  ol: ({ children }) => <ol className="space-y-1 pl-5 list-decimal marker:text-[var(--mist-dim)]">{children}</ol>,
  code: ({ children }) => <code className="rounded bg-white/5 px-1 py-0.5 text-[12.5px]">{children}</code>,
  table: ({ children }) => (
    <div className="overflow-x-auto my-1">
      <table className="text-xs border-collapse">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-[var(--ink-line)] px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-[var(--ink-line)] px-2 py-1">{children}</td>,
  a: ({ children }) => <span className="underline decoration-dotted">{children}</span>,
};

export default function Markdown({ testo, className }: { testo: string; className?: string }) {
  return (
    <div className={cn("space-y-2 leading-[1.55] text-[13.5px]", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} components={STILI}>
        {testo}
      </ReactMarkdown>
    </div>
  );
}
