// Configurazione ESLint unica del framework (QA-04): regole di Next.js (core web vitals) e TypeScript.
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
  {
    rules: {
      // codice storico tipizzato con any: si stringe un passo alla volta, non con un'unica riscrittura
      "@typescript-eslint/no-explicit-any": "off",
      // regole del React Compiler (eslint-plugin-react-hooks 7) sul codice storico di ARKimede: effetti che chiamano
      // funzioni dichiarate più sotto, setState sincroni negli effetti, icone scelte durante il render. Funzionano;
      // restano avvisi da ridurre a ogni modifica delle pagine, non errori che fermano la build.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/static-components": "warn",
    },
  },
];

export default config;
