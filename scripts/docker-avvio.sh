#!/bin/sh
# ARKimede · avvio dentro il container: tabelle, dati di esempio al primo avvio, poi l'app.
set -e
mkdir -p /data
# Crea o aggiorna le tabelle dallo schema Drizzle (senza domande: il database è solo locale).
npx drizzle-kit push --force
# I seed inseriscono senza controllare i doppioni: si caricano una volta sola.
if [ ! -f /data/.seed-fatto ]; then
  for f in src/db/seeds/*.ts; do echo "seed: $f"; npx tsx "$f"; done
  touch /data/.seed-fatto
fi
exec npx next start -p 3000
