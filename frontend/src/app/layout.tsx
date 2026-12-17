import type { Metadata } from "next";
import { connection } from "next/server";
import "./globals.css";
import { variabiliFont } from "./font";
import NavWrapper from "@/components/layout/NavWrapper";
import Link from "next/link";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "ARKimede IT Architect",
  description: "Piattaforma AI per la gestione enterprise di applicazioni e tecnologie, design architetturali e strategia IT: affianca ai tuoi esperti umani un consulente tech digitale.",
};

// La CSP ha un nonce per richiesta (src/proxy.ts): le pagine si generano a ogni richiesta, così Next può
// mettere il nonce sui propri script.
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  return (
    <html lang="it" className={`dark ${variabiliFont}`} suppressHydrationWarning>
      <body>

        {/* Mesh Background */}
        <div className="mesh-bg">
          <div className="blob-3"></div>
          <div className="grid-dots"></div>
          <svg className="orbits" viewBox="0 0 1600 1600" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity=".55" />
                <stop offset="100%" stopColor="#22D3EE" stopOpacity=".35" />
              </linearGradient>
              <radialGradient id="ringFade" cx="50%" cy="50%" r="50%">
                <stop offset="55%" stopColor="white" stopOpacity="1" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </radialGradient>
              <mask id="fadeMask">
                <rect width="1600" height="1600" fill="url(#ringFade)" />
              </mask>
            </defs>
            <g mask="url(#fadeMask)" fill="none" stroke="url(#ringGrad)">
              <circle cx="800" cy="360" r="230" strokeWidth="1" />
              <circle cx="800" cy="360" r="360" strokeWidth="1" />
              <circle cx="800" cy="360" r="500" strokeWidth="1" />
              <circle cx="800" cy="360" r="650" strokeWidth="1" />
            </g>
            <g>
              <circle cx="800" cy="130" r="4" fill="#8B5CF6" opacity=".9" />
              <circle cx="1030" cy="360" r="4" fill="#22D3EE" opacity=".8" />
              <circle cx="547" cy="613" r="4" fill="#8B5CF6" opacity=".7" />
              <circle cx="1154" cy="714" r="4" fill="#22D3EE" opacity=".6" />
            </g>
          </svg>
        </div>

        <svg width="0" height="0" style={{ position: "absolute" }}>
          <defs>
            <linearGradient id="iconGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
        </svg>

        <div className="app-layout">
          <NavWrapper />
          <main className="main-content">
            <div className="content-scroll">
              {children}
            </div>
          </main>
        </div>

        <Toaster />
      </body>
    </html>
  );
}