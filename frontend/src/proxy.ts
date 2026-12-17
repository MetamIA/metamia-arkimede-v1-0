import { NextResponse, type NextRequest } from "next/server";
import { autenticazioneAttiva, haSessione } from "@/lib/sessione";

// pagine aperte anche senza sessione
const PUBBLICHE = ["/login"];

// loghi di tecnologie, cloud e vendor (stessi host di images.remotePatterns in next.config.ts)
const IMMAGINI = ["https://www.google.com", "https://*.gstatic.com", "https://upload.wikimedia.org", "https://www.vectorlogo.zone"].join(" ");

// CSP con nonce per richiesta (SEC-10, ZAP 10055): solo gli script con il nonce di questa pagina
// (quelli di Next) si eseguono. Anche gli elementi <style> vogliono il nonce; 'unsafe-inline' resta solo per
// gli attributi style scritti da React (style-src-attr: non eseguono codice). Niente upgrade-insecure-requests:
// in locale l'app si apre su http://localhost.
// Tre librerie iniettano un proprio <style> senza nonce: se ne autorizza il contenuto esatto con l'hash SHA-256.
// Se una nuova versione cambia quel CSS la NRT lo segnala (errore CSP in console): ricalcolare l'hash.
const STILI_LIBRERIE = [
  "'sha256-StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY='", // sonner (notifiche)
  "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='", // <style> vuoto: sonner lo inserisce e poi lo riempie
  "'sha256-/aQdAPrD+kc0v7HnGQTuKBtoP6ZN+lnzOGVJ1Qt6dfw='", // react-zoom-pan-pinch (mappa dell'architettura)
  "'sha256-vGQdhYJbTuF+M8iCn1IZCHpdkiICocWHDq4qnQF4Rjw='", // @radix-ui/react-scroll-area (chat)
].join(" ");

export function proxy(request: NextRequest) {
  // SEC-01: con l'autenticazione attiva le pagine richiedono una sessione; le API le protegge il backend (401)
  const { pathname, search } = request.nextUrl;
  if (autenticazioneAttiva() && !haSessione(request) && !PUBBLICHE.includes(pathname)) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("da", pathname + search);
    return NextResponse.redirect(login);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const sviluppo = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${sviluppo ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}' ${STILI_LIBRERIE}`,
    "style-src-attr 'unsafe-inline'",
    "font-src 'self'",
    `img-src 'self' data: blob: ${IMMAGINI}`,
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const intestazioni = new Headers(request.headers);
  intestazioni.set("x-nonce", nonce);
  intestazioni.set("Content-Security-Policy", csp);
  const risposta = NextResponse.next({ request: { headers: intestazioni } });
  risposta.headers.set("Content-Security-Policy", csp);
  return risposta;
}

export const config = {
  matcher: [
    {
      // pagine soltanto: il BFF /api e i file statici non sono documenti HTML
      source: "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
