import type { NextConfig } from "next";

// Intestazioni di sicurezza su ogni risposta (SEC-10). La CSP delle pagine ha un nonce per richiesta e la
// scrive src/proxy.ts; qui resta quella, chiusa, delle risposte del BFF (/api).
const CSP_NON_PAGINE = "default-src 'none'; frame-ancestors 'none'";

// Loghi esterni ammessi (SEC-10): favicon di Google per le tecnologie (/api/logo), loghi di cloud e vendor
// nelle schede delle farm. L'originale accettava qualunque host http e https: l'ottimizzatore di immagini
// diventava un proxy aperto verso qualsiasi indirizzo.
const HOST_IMMAGINI = ["www.google.com", "*.gstatic.com", "upload.wikimedia.org", "www.vectorlogo.zone"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // exceljs si carica da node_modules sul server (non nel bundle): la sua dipendenza unzipper ha un require
  // opzionale di @aws-sdk/client-s3 che il bundler proverebbe a risolvere. Nel browser si usa dist/exceljs.min.js.
  serverExternalPackages: ["exceljs"],
  images: {
    remotePatterns: HOST_IMMAGINI.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Content-Security-Policy", value: CSP_NON_PAGINE }] },
    ];
  },
};

export default nextConfig;
