# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm

# Copy manifest and install ALL deps (dev included — needed for tsc, ts-node, etc.)
# --ignore-scripts: prevents postinstall prisma generate before schema is present
COPY package.json ./
RUN pnpm install --no-frozen-lockfile --ignore-scripts

# Copy full source (includes prisma/ schema and prisma.config.ts)
COPY . .

# Generate Prisma client (schema now present) — must run before tsc
RUN pnpm exec prisma generate

# Compile TypeScript → dist/
RUN pnpm run build

# Stage 2: Production
FROM node:20-alpine AS runner
WORKDIR /app

RUN npm install -g pnpm

# Install production dependencies only
# --ignore-scripts: skip postinstall so we control when prisma generate runs
COPY package.json ./
RUN pnpm install --no-frozen-lockfile --prod --ignore-scripts

# Copy compiled output from builder
COPY --from=builder /app/dist ./dist

# Copy Prisma schema + config so we can generate the client
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

# Generate Prisma client in the runner using the production prisma CLI
# (prisma is in dependencies so it is available after --prod install)
RUN pnpm exec prisma generate

EXPOSE 4000

CMD ["node", "dist/index.js"]
