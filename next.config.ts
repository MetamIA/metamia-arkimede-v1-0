import type { NextConfig } from "next";
import path from "node:path";

// ARKIMEDE_BUILD_TOLLERANTE=1 (solo l'immagine Docker): non fermare la build sugli errori TypeScript ed
// ESLint già presenti nel codice (README, «Limiti noti e decisioni»). Fuori da Docker i controlli restano.
const TOLLERANTE = process.env.ARKIMEDE_BUILD_TOLLERANTE === '1';

const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: TOLLERANTE },
  eslint: { ignoreDuringBuilds: TOLLERANTE },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  outputFileTracingRoot: path.resolve(__dirname, '../../')
};

export default nextConfig;
