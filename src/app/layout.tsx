import type { Metadata } from "next";
import "./globals.css";
import VisualEditsMessenger from "../visual-edits/VisualEditsMessenger";
import ErrorReporter from "@/components/ErrorReporter";
import NavWrapper from "@/components/NavWrapper";
import Script from "next/script";
import Link from "next/link";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "ARKimede IT Architect",
  description: "Piattaforma AI per la gestione enterprise di applicazioni e tecnologie, design architetturali e strategia IT: affianca ai tuoi esperti umani un consulente tech digitale.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="it" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <Script
          id="orchids-browser-logs"
          src="https://slelguoygbfzlpylpxfs.supabase.co/storage/v1/object/public/scripts/orchids-browser-logs.js"
          strategy="afterInteractive"
          data-orchids-project-id="34fedeb0-d04f-4ec8-ac68-4c896c3ca368"
        />
        <ErrorReporter />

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

        <Script
          src="https://slelguoygbfzlpylpxfs.supabase.co/storage/v1/object/public/scripts//route-messenger.js"
          strategy="afterInteractive"
          data-target-origin="*"
          data-message-type="ROUTE_CHANGE"
          data-include-search-params="true"
          data-only-in-iframe="true"
          data-debug="true"
          data-custom-data='{"appName": "ARKimede IT Architect", "version": "1.0.0", "greeting": "hi"}'
        />
        <Toaster />
        <VisualEditsMessenger />
      </body>
    </html>
  );
}