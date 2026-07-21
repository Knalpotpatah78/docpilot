# syntax=docker/dockerfile:1

ARG NODE_VERSION=22

# ---------------------------------------------------------------------------
# Base: shared Alpine runtime with dumb-init for proper signal handling
# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache dumb-init \
  && addgroup -S nodejs \
  && adduser -S nodejs -G nodejs

# ---------------------------------------------------------------------------
# Production dependencies only (smaller layer for final image)
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---------------------------------------------------------------------------
# Full install + TypeScript compile
# ---------------------------------------------------------------------------
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---------------------------------------------------------------------------
# Development: hot-reload with tsx watch (source mounted via compose)
# ---------------------------------------------------------------------------
FROM base AS development
ENV NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN mkdir -p uploads tmp generated \
  && chown -R nodejs:nodejs /app
USER nodejs
EXPOSE 5000
ENTRYPOINT ["dumb-init", "--"]
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------------------
# Production: minimal runtime (compiled JS + prod deps only)
# ---------------------------------------------------------------------------
FROM base AS production
ENV NODE_ENV=production
COPY --from=deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nodejs:nodejs /app/dist ./dist
COPY --chown=nodejs:nodejs package.json ./
RUN mkdir -p uploads tmp generated \
  && chown -R nodejs:nodejs uploads tmp generated
USER nodejs
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:5000/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
