"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Map, MessageSquare, Layers, History, ArrowRight } from "lucide-react";
import Uscita from "@/components/layout/Uscita";

const pages = [
  {
    href: "/architecture",
    icon: Map,
    title: "Mappa Interattiva",
    description:
      "Vista completa del patrimonio applicativo, tecnologico e infrastrutturale. DB completo, vista multi-livello e filtri avanzati.",
  },
  {
    href: "/chatbot",
    icon: MessageSquare,
    title: "Enterprise Architect AI",
    description:
      "Assistente AI che interroga il DB in linguaggio naturale. Document Parsing con commit, rollback e snapshot.",
  },
  {
    href: "/solution-architect",
    icon: Layers,
    title: "Solution Architect",
    description:
      "Mappe architetturali applicative e infrastrutturali generate dall'AI. Esporta diagrammi ed Excel con dropdown.",
  },
  {
    href: "/changelogs",
    icon: History,
    title: "Storico Modifiche",
    description:
      "Log completo delle modifiche al DB con rollback tramite snapshot. Tracciabilità e timestamp.",
  },
];

export default function Home() {
  return (
    <div className="min-h-[calc(100vh-2px)] flex flex-col items-center justify-center relative px-4 sm:px-8">
      <div className="fixed top-4 right-4 z-30 w-auto">
        <Uscita className="border" />
      </div>
      <div className="relative z-10 mx-auto max-w-5xl w-full flex flex-col items-center justify-center min-h-[calc(100vh-2px)] py-8">
        {/* Hero Section - full viewport */}
        <div className="w-full text-center">
          {/* Logo - massive */}
          <div className="flex justify-center mb-6">
            <Image
              src="/images/metamia-logo.png"
              alt="MetamIA"
              width={700}
              height={700}
              className="w-[90%] md:w-[80%] lg:w-[70%] max-w-[700px] h-auto"
              style={{ filter: "drop-shadow(0 0 100px rgba(91,55,227,0.6)) drop-shadow(0 0 180px rgba(34,211,238,0.3))" }}
              priority
            />
          </div>

          {/* Title */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] mb-3" style={{ fontFamily: "var(--font-grotesk), sans-serif" }}>
            <span className="bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              ARKimede IT Architect
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg max-w-2xl mx-auto leading-relaxed font-light" style={{ color: "var(--mist)" }}>
            Piattaforma AI per la gestione enterprise di applicazioni e tecnologie,
            design architetturali e strategia IT: affianca ai tuoi esperti umani
            un consulente tech digitale.
          </p>

          {/* CTA Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center items-center">
            <Button
              asChild
              className="h-10 px-6 text-sm font-semibold rounded-xl text-white shadow-lg transition-all duration-300 border-0"
              style={{
                background: "linear-gradient(135deg, var(--violet), var(--violet-bright))",
                boxShadow: "0 8px 20px -8px rgba(91,55,227,0.6)"
              }}
            >
              <Link href="/architecture">
                <Map className="mr-1.5 h-4 w-4" />
                Esplora la Mappa
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 px-6 text-sm font-semibold rounded-xl transition-all duration-300"
              style={{
                background: "rgba(255,255,255,0.02)",
                backdropFilter: "blur(10px)",
                borderColor: "var(--ink-line)",
                color: "var(--white)"
              }}
            >
              <Link href="/chatbot">
                <MessageSquare className="mr-1.5 h-4 w-4" />
                Prova il Chatbot
              </Link>
            </Button>
          </div>
        </div>

        {/* Page Cards */}
        <div className="w-full max-w-4xl mt-8">
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2">
            {pages.map((page) => {
              const Icon = page.icon;
              return (
                <Link
                  key={page.href}
                  href={page.href}
                  className="group relative overflow-hidden rounded-xl p-4 transition-all duration-500"
                  style={{
                    background: "var(--ink-panel)",
                    border: "1px solid var(--ink-line)",
                  }}
                >
                  <div
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    style={{
                      background: "linear-gradient(135deg, rgba(91,55,227,0.22), rgba(34,211,238,0.10))",
                    }}
                  />

                  <div className="relative">
                    <div className="flex items-start gap-3">
                      {/* Icon */}
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          background: "linear-gradient(135deg, rgba(91,55,227,0.22), rgba(34,211,238,0.10))",
                          border: "1px solid rgba(91,55,227,0.45)",
                        }}
                      >
                        <Icon className="h-5 w-5" style={{ color: "var(--violet-bright)" }} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <h3
                          className="text-sm font-semibold mb-0.5 transition-colors"
                          style={{ color: "var(--white)", fontFamily: "var(--font-grotesk), sans-serif" }}
                        >
                          {page.title}
                        </h3>
                        <p
                          className="text-xs leading-relaxed transition-colors"
                          style={{ color: "var(--mist)" }}
                        >
                          {page.description}
                        </p>
                      </div>
                    </div>

                    {/* Bottom arrow */}
                    <div
                      className="mt-2 flex items-center gap-1 text-xs font-medium transition-colors"
                      style={{ color: "var(--mist-dim)" }}
                    >
                      <span style={{ color: "var(--violet-bright)" }}>Esplora</span>
                      <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" style={{ color: "var(--violet-bright)" }} />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

      {/* ARKimede footer banner */}
      <div className="w-full max-w-4xl mt-10 flex flex-col items-center gap-3">
        <div style={{ width: 120, height: 1, background: "linear-gradient(90deg, transparent, var(--mist-dim), transparent)", opacity: 0.35 }} />
        <span style={{
          fontFamily: "var(--font-grotesk), sans-serif",
          fontSize: 13,
          color: "var(--mist-dim)",
          fontWeight: 500,
          letterSpacing: "0.04em",
        }}>
          &copy; 2026 ARKimede - Piattaforma AI per l&apos;Enterprise Architecture
        </span>
      </div>
  </div>
</div>
  );
}