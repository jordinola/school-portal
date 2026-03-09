# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm

# Copy package manifest and install all deps (dev included for build)
# --ignore-scripts prevents postinstall (prisma generate) from running before prisma/ is copied
COPY package.json ./
RUN pnpm install --no-frozen-lockfile --ignore-scripts

# Copy source
COPY . .

# Generate Prisma client BEFORE compiling TypeScript (tsc needs Prisma types)
RUN pnpm exec prisma generate

# Compile TypeScript
RUN pnpm run build

# Stage 2: Production
FROM node:20-alpine AS runner
WORKDIR /app

RUN npm install -g pnpm

# Install only production dependencies
COPY package.json ./
RUN pnpm install --no-frozen-lockfile --prod --ignore-scripts

# Copy compiled output
COPY --from=builder /app/dist ./dist

# Copy Prisma schema and config (needed at runtime for migrations)
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Copy generated Prisma client from builder
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma/client ./node_modules/@prisma/client

EXPOSE 4000

CMD ["node", "dist/index.js"]
