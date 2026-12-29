# Sportex

Multi-tenant sports club and academy management platform.

## Monorepo Layout

- `apps/mobile` — Expo (React Native + TypeScript) Member & Coach app
- `apps/api` — NestJS (TypeScript) REST API + MySQL 8 (Prisma ORM)
- `apps/console` — Next.js (TypeScript) Admin, Doctor & Gate web console
- `packages/ui` — Design tokens and shared UI components
- `packages/shared` — Shared Zod schemas, error codes, and types

## Local Setup

1. Start Docker Desktop, then start infrastructure services:
   ```bash
   cp .env.example .env
   docker compose up -d
   ```
2. Install dependencies and generate Prisma client:
   ```bash
   pnpm install
   pnpm db:generate
   pnpm db:migrate
   pnpm db:seed
   ```
3. Run development servers:
   ```bash
   pnpm dev:api
   pnpm dev:console
   pnpm dev:mobile
   ```

## Demo Accounts (Club: `gezira`, Password: `Password123!`)

- **Coach**: `ahmed.samir@coach.gezira.club`
- **Doctor**: `doctor@gezira.club`
- **Admin**: `admin@gezira.club`
- **Gate Staff**: `gate@gezira.club`
- **Member (Main)**: `mona.adel@gezira.club` (`GZ-10001`, children: Salma Ahmed, Youssef Ahmed)
- **Member (Affiliate 21+)**: `omar.adel@gezira.club` (`GZ-10004`)
- **Unregistered Member (for Signup OTP)**: `GZ-10099` (Layla Hassan)

## Tests

```bash
pnpm typecheck
pnpm test
```
