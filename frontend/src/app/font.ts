// Font del design system MetamIA serviti dall'app stessa (next/font li scarica alla build):
// nessuna richiesta a Google dal browser (privacy) e nessun foglio di stile esterno senza SRI (ZAP 90003).
import { IBM_Plex_Sans, Space_Grotesk } from "next/font/google";

export const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap" });
export const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-grotesk", display: "swap" });

export const variabiliFont = `${plex.variable} ${grotesk.variable}`;
