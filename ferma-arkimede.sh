#!/usr/bin/env bash
# ARKimede · ferma tutti i servizi (i dati restano nei volumi Docker).
cd "$(dirname "$0")" && docker compose stop && echo "ARKimede è fermo. I dati sono conservati."
