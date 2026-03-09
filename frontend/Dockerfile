# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm

# Accept NEXT_PUBLIC_* at build time (Next.js bakes these in during next build)
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# Copy lockfile from repo root (context is repo root) and frontend package.json
COPY pnpm-lock.yaml ./
COPY frontend/package.json ./package.json

# Install dependencies using the root lockfile for consistent versions
RUN pnpm install --frozen-lockfile --ignore-scripts

# Copy frontend source
COPY frontend/ .

# Build Next.js
RUN pnpm run build

# Stage 2: Production
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Copy standalone output (requires output: 'standalone' in next.config.ts)
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

EXPOSE 3000

CMD ["node", "server.js"]
