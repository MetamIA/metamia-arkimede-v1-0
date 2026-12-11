import type { NextConfig } from "next";
import path from "node:path";

const LOADER = path.resolve(__dirname, 'src/visual-edits/component-tagger-loader.js');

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
  outputFileTracingRoot: path.resolve(__dirname, '../../'),
  turbopack: {
    rules: {
      "*.{jsx,tsx}": {
        loaders: [LOADER]
      }
    }
  }
};

export default nextConfig;
// Orchids restart: 1767177007744
