# MetamIA · immagine del database (DB-01): pgvector/pgvector:1.0.0-pg18 con le correzioni di sicurezza disponibili.
# Componente standard del framework, copiato identico nei prodotti (db/Dockerfile).
# - pacchetti Debian aggiornati all'ultima versione corretta (Trivy --ignore-unfixed: le vulnerabilità con
#   correzione pubblicata spariscono a ogni ricostruzione);
# - gosu (binario Go compilato con una libreria standard vecchia: 31 vulnerabilità HIGH/CRITICAL) rimosso;
# - il processo gira come utente postgres fin dall'avvio: la cartella dei dati nell'immagine e nei volumi è già
#   sua. Se qualcuno avvia il container come root, l'entrypoint passa a postgres con setpriv di util-linux.
FROM pgvector/pgvector:1.0.0-pg18
RUN apt-get update \
 && apt-get upgrade -y --no-install-recommends \
 && rm -rf /var/lib/apt/lists/* \
 && sed -i 's/exec gosu postgres /exec setpriv --reuid=postgres --regid=postgres --init-groups /' /usr/local/bin/docker-entrypoint.sh \
 && ! grep -q gosu /usr/local/bin/docker-entrypoint.sh \
 && rm /usr/local/bin/gosu
USER postgres
