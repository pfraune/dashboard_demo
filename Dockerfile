# Muss zu .node-version passen.
ARG NODE_VERSION=26.15.1

FROM node:${NODE_VERSION}-slim AS bau
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:${NODE_VERSION}-slim
WORKDIR /app
# Ein Socket statt eines Ports: Tailscale im Userspace-Modus reicht jeden Port auf 127.0.0.1 ins Tailnet durch,
# und dort ließe sich die Kontoangabe fälschen. Den Socket erreicht nur Tailscale Serve.
ENV NODE_ENV=production \
	SOCKET_PATH=/run/dashboard/dashboard.sock \
	PROTOCOL_HEADER=x-forwarded-proto \
	HOST_HEADER=x-forwarded-host \
	DASHBOARD_DATENBANK=/daten/dashboard.db
COPY --from=bau /app/package.json ./
COPY --from=bau /app/node_modules ./node_modules
COPY --from=bau /app/build ./build
RUN mkdir -p /daten /run/dashboard && chown node:node /daten /run/dashboard
USER node
CMD ["node", "build/index.js"]
