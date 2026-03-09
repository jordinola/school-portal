# Stage 1: Build
# Context: repo root (set in docker-compose.yml)
FROM node:20-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm

# Accept NEXT_PUBLIC_* at build time (Next.js bakes these in during next build)
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Copy workspace manifests and lockfile so pnpm can resolve the full workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY frontend/package.json ./frontend/package.json

# Install only frontend dependencies using the workspace lockfile
RUN pnpm install --frozen-lockfile --filter frontend --ignore-scripts

# Copy frontend source
COPY frontend/ ./frontend/

# Build Next.js
WORKDIR /app/frontend
RUN pnpm run build

# Stage 2: Production
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copy standalone output (requires output: 'standalone' in next.config.ts)
COPY --from=builder /app/frontend/.next/standalone ./
COPY --from=builder /app/frontend/.next/static ./.next/static
COPY --from=builder /app/frontend/public ./public

EXPOSE 3000

CMD ["node", "server.js"]
