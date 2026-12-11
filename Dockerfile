# ARKimede · app Next.js con database libSQL in un file (volume /data).
FROM node:22-slim AS build
WORKDIR /app
COPY package.json ./
# Il repository ha bun.lock e nessun package-lock: si risolve con npm. drizzle-kit e tsx servono
# all'avvio (tabelle e seed) e non sono fra le dipendenze del progetto: si installano solo qui.
# --legacy-peer-deps: react è fissato a 19.0.0, sotto il minimo dichiarato da @ai-sdk/react.
RUN npm install --legacy-peer-deps --no-audit --no-fund \
 && npm install --legacy-peer-deps --no-save --no-audit --no-fund drizzle-kit@0.31 tsx@4
COPY . .
ENV ARKIMEDE_BUILD_TOLLERANTE=1 NEXT_TELEMETRY_DISABLED=1
# il client libSQL si crea all'import dei moduli: per la build basta un file vuoto e usa e getta
RUN TURSO_CONNECTION_URL=file:/tmp/build.db npx next build && rm -f /tmp/build.db

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
EXPOSE 3000
CMD ["sh", "scripts/docker-avvio.sh"]
