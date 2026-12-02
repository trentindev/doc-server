# Étape 1 : installation des dépendances de production.
# better-sqlite3 contient du code natif ; s'il n'existe pas de version précompilée pour la
# version de Node.js de l'image, npm le compile avec node-gyp, qui exige Python, make et g++.
FROM node:24-bookworm-slim AS deps

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# Étape 2 : image d'exécution, sans outils de compilation, utilisateur non privilégié.
FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY server ./server
COPY static ./static
COPY custom ./custom

RUN mkdir -p /data/documentation /data/application && chown node:node /data/application

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/healthz').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

CMD ["node", "server/server.js"]
