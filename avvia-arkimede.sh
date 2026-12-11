#!/usr/bin/env bash
# ARKimede · avvio su Mac e Linux (su Mac basta un doppio clic su avvia-arkimede.command).
# Serve Docker Desktop (Mac) o Docker Engine (Linux). La prima volta costruisce le immagini: 5-10 minuti.
set -euo pipefail
cd "$(dirname "$0")"
URL="http://localhost:3001"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker non è installato. Scaricalo da https://www.docker.com/products/docker-desktop/ e riprova."; exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "Avvio Docker…"; (open -a Docker 2>/dev/null || true)
  for _ in $(seq 1 60); do docker info >/dev/null 2>&1 && break; sleep 2; done
  docker info >/dev/null 2>&1 || { echo "Docker non risponde: aprilo a mano e riprova."; exit 1; }
fi
if [ ! -f .env.local ]; then
  cp .env.docker.example .env.local
  echo "Ho creato .env.local: scrivi la chiave Groq (e, se ce l'hai, GOOGLE_GENERATIVE_AI_API_KEY) dopo GROQ_API_KEY= e salva (senza chiavi si naviga il metamodello; chat, Solution Architect e parser restano spenti)."
  if [ -t 0 ]; then
    (open -t .env.local 2>/dev/null || xdg-open .env.local 2>/dev/null || ${EDITOR:-nano} .env.local) || true
    read -r -p "Premi Invio quando hai salvato il file… " _
  fi
fi
echo "Avvio di ARKimede (database e interfaccia)…"
docker compose up -d --build
echo "Attendo che l'interfaccia sia pronta…"
# basta una risposta qualsiasi: alcune app chiedono la password (401)
for _ in $(seq 1 180); do curl -s -o /dev/null "$URL" && break; sleep 2; done
(open "$URL" 2>/dev/null || xdg-open "$URL" 2>/dev/null || true)
echo "ARKimede è pronto su $URL"
echo "Resta acceso anche chiudendo questa finestra. Per fermarlo: ferma-arkimede.sh (o .command)."
