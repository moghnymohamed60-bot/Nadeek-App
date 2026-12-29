# One file for both servers. Build with --target api or --target console.
FROM node:22-bookworm-slim AS base
RUN npm install -g pnpm@12.31.0 && apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/console/package.json apps/console/
COPY packages/shared packages/shared

FROM base AS api
RUN pnpm install --frozen-lockfile --ignore-scripts --filter @sportex/api... && pnpm --filter @sportex/shared build && pnpm --filter @sportex/api rebuild
COPY apps/api apps/api
# Generating the client reads the schema only. No database is contacted.
RUN cd apps/api && DATABASE_URL=mysql://build:build@localhost/build npx prisma generate && pnpm build
WORKDIR /app/apps/api
EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_DEMO\" = \"true\" ]; then npx tsx prisma/seed.ts; fi && exec node dist/src/main.js"]

FROM base AS console
ARG NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm install --frozen-lockfile --ignore-scripts --filter @sportex/console... && pnpm --filter @sportex/shared build
COPY apps/console apps/console
RUN pnpm --filter @sportex/console build
WORKDIR /app/apps/console
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
