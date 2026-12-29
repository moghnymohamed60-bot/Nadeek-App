# Sportex

A sports club app for members, players and coaches, with a web console for the club's staff. One installation serves many clubs. The full specification is in [docs/SPEC.md](docs/SPEC.md).

| Folder | What it is |
|---|---|
| `apps/mobile` | Expo app for members, players and coaches |
| `apps/api` | NestJS REST API with MySQL 8 and Prisma |
| `apps/console` | Next.js console for admins, doctors and the gate, and the public visitor pass page |
| `packages/shared` | Validation rules, error codes, API client, dates |
| `packages/ui` | Colours, type, icons, app components and the texts (`src/i18n/en.json`) |
| `e2e`, `.maestro` | End-to-end tests in the browser and on a phone |

## Start it

You need Node 22 or newer and pnpm 12 (`corepack enable`).

**With Docker.** This starts MySQL, file storage, a test mailbox, the API and the console, with demo data:

```bash
cp .env.example .env
docker compose up --build
```

**Without Docker.** This starts a temporary MySQL and the API. Emails are printed in the terminal, files go to a local folder, and the data is gone when you stop it:

```bash
pnpm install && pnpm db:generate
pnpm dev:local
pnpm dev:console      # in a second terminal
```

Then start the app in another terminal:

```bash
pnpm install          # once, if you used Docker
pnpm dev:mobile       # i = iOS, a = Android, w = browser preview
```

A phone cannot reach `localhost` on your computer. Set `EXPO_PUBLIC_API_URL`, `API_PUBLIC_URL` and `S3_PUBLIC_ENDPOINT` to its network address first, for example `http://192.168.1.20:3001/api/v1`. Push notifications need a [development build](https://docs.expo.dev/develop/development-builds/introduction/).

| | Address |
|---|---|
| Console | http://localhost:3000 |
| API documentation | http://localhost:3001/api/docs |
| Test mailbox (Docker) | http://localhost:8025 |

## Demo accounts

The club is `gezira` and every password is `Password123!`.

| Who | Email | Good for |
|---|---|---|
| Affiliate member and player | haya.tanany@gezira.club | Dashboard, bookings, visitors |
| Main member, parent | ahmed.tanany@gezira.club | Family, renewals, registering a child |
| Affiliate member over 21 | omar.adel@gezira.club | Switching to a main membership |
| Injured player | zeina.mahmoud@gezira.club | An active recovery plan |
| Basketball coach | ahmed.samir@coach.gezira.club | All coach screens |
| Football coach | hossam.reda@coach.gezira.club | A coach with several teams |
| Doctor, admin, gate | doctor@, admin@, gate@gezira.club | The console |

- **Sign up:** member ID `204540` with layla.hassan@gezira.club has no account yet.
- **Add to a family:** Youssef Tanany, member ID `204519`, born 22 August 2015.
- **Test payments:** card `4242 4242 4242 4242` works and `4000 0000 0000 0002` is declined. Use any future date and any security code. A wallet number that ends in `0002` is declined.

The demo week moves with the calendar. Set `SEED_ANCHOR=2026-12-05` before seeding to get the dates of the design.

## Tests

```bash
pnpm typecheck
pnpm test                               # unit tests
pnpm --filter @sportex/api test:int     # the API with a real MySQL
pnpm test:e2e                           # the ten workflows, app and console together
maestro test .maestro                   # on an emulator or phone with the app installed
```

The API and end-to-end tests start their own MySQL. `test:int` uses port 3307, or the server in `TEST_DATABASE_URL`, whose database name must end in `_test`. The end-to-end tests use ports 3100, 3101, 3102 and 3307, and Microsoft Edge (`E2E_CHANNEL=chrome` for Chrome). They change the demo data, so start them without an API on port 3101.

After changing a text in the app, run `pnpm i18n`. To add Arabic, copy `en.json` to `ar.json`, translate the values and register the file in `packages/ui/src/i18n/index.ts`. Notifications, emails and the console are written in English on the server and are not in this file.

## Before going live

- Set your own `JWT_ACCESS_SECRET` and `QR_SIGNING_SECRET`. The API refuses to start in production with the example values.
- Set `SEED_DEMO=false`, `CORS_ORIGINS`, and `TRUST_PROXY=1` behind a proxy. Serve everything over HTTPS.
- Set `PAYMENT_PROVIDER=paymob` and the `PAYMOB_*` values. Test a payment, a declined payment and a refund in Paymob's test mode first. They have not been tried with a real Paymob account.
- Set `CLAMAV_HOST`, so that uploaded documents are scanned for viruses. Without it only the file type is checked.
- Run the timed jobs on one API server only (`JOBS=off` on the others).
- Ask a lawyer to check the privacy text and the storage periods against Law 151/2020.
