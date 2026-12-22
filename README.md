# MessWise

MessWise is a mess (shared kitchen) management platform for hostels and shared homes. A mess keeps one shared fund: members put cash in, expenses go out, meals are recorded per day, and the app works out each member's meal rate and what they owe.

This repository holds the API and the web app. A native Android app (Kotlin, Jetpack Compose) uses the same API and lives in its own repository.

| Part | Stack |
| --- | --- |
| API | Node.js 22+, Express 5, Prisma 7, PostgreSQL, Zod, JWT |
| Web | React (Vite), deployed with a single-page-app rewrite (`apps/frontend/vercel.json`) |
| Android | Kotlin, Jetpack Compose, Material 3 (separate repository) |

## Features

- **Accounts:** email and password with email verification, Google sign-in, refresh-token sessions, password reset by email.
- **Messes:** create a mess, switch between messes, invite members by email, accept or decline invitations.
- **Roles:** `ADMIN`, `MEAL_MANAGER`, `FUND_MANAGER` and `MEMBER`.
- **Funds:** cash in and cash out, transaction history with running balance, edit and delete, monthly totals.
- **Meals:** per-day meal records for each member (single day or a date range), meal totals and the meal rate for a month.
- **Dues:** each member's due for the current month, due history by month, and clearing a due.
- **Summary:** a monthly summary with charts and a text report you can copy, share, send on WhatsApp or download.
- **Android updates:** the API tells the Android app whether a newer APK is available.

### Who can do what

| Action | Roles |
| --- | --- |
| Cash in or out for yourself | Any member |
| Record transactions for others, edit transactions, clear dues | `ADMIN`, `FUND_MANAGER` |
| Delete transactions, invite members, change roles, remove members | `ADMIN` |
| Add, edit and delete meals | `ADMIN`, `MEAL_MANAGER` |

## Repository layout

```text
apps/backend/
  src/
    config/        # Prisma client, CORS, mailer
    controllers/   # Request handlers
    middleware/    # Authentication, validation
    routes/        # Express routers
    services/      # Business logic
    utils/         # Helpers (tokens, dates)
    validators/    # Zod schemas
  tests/           # Jest + Supertest
apps/frontend/     # React + Vite web app
prisma/            # Schema and migrations
prisma.config.ts   # Prisma CLI configuration (reads DIRECT_URL)
docker-compose.yml # Local PostgreSQL
```

## Getting started

Requirements: Node.js 22 or newer, Docker (for the local database).

1. Start PostgreSQL:

   ```bash
   npm run db:up
   ```

2. Install dependencies:

   ```bash
   npm install
   npm install --prefix apps/frontend
   ```

3. Create the env files:

   ```bash
   cp .env.example .env
   cp apps/frontend/.env.example apps/frontend/.env
   ```

   Then edit `.env`: set `DIRECT_URL` (see below) and replace `JWT_ACCESS_SECRET`.

4. Apply the migrations and generate the Prisma client:

   ```bash
   npx prisma migrate deploy
   npm run prisma:generate
   ```

5. Run the API and the web app (two terminals):

   ```bash
   npm run dev
   npm run dev:frontend
   ```

| What | URL |
| --- | --- |
| API | http://localhost:3000/api/v1 |
| Health check | http://localhost:3000/health |
| Web app | http://localhost:5173 |

When you change `prisma/schema.prisma`, create a migration with `npm run prisma:migrate`.

## Environment variables

Never commit real values. `.env` is for local use only; set production values in your host's dashboard.

### Backend (`.env`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Connection string the API uses at runtime. |
| `DIRECT_URL` | Connection string the Prisma CLI uses for migrations. On a pooled host (for example Neon) this must be the direct, non-pooled URL. Locally it can equal `DATABASE_URL`. |
| `PORT` | API port. Defaults to `3000`. |
| `NODE_ENV` | `development` or `production`. |
| `FRONTEND_URL` | Allowed browser origin(s), comma separated. Also used to build the links in emails. No trailing slash. |
| `JWT_ACCESS_SECRET` | Secret for signing access tokens. Use a long random value. |
| `JWT_ACCESS_EXPIRES_IN` | Access token lifetime. Defaults to `15m`. |
| `GOOGLE_CLIENT_ID` | Google OAuth **Web** client ID, used to verify Google sign-in tokens. |
| `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | Mailjet API key, secret and sender address for verification, reset and invitation emails. |
| `APP_LATEST_VERSION_CODE` | Newest released Android `versionCode`. Offers an optional update. |
| `APP_MIN_VERSION_CODE` | Oldest Android `versionCode` still allowed. Older apps must update. |
| `APP_APK_URL` | Direct HTTPS link to the signed APK. |
| `APP_UPDATE_URL` | Page opened when the APK cannot be downloaded in the app. Defaults to the first `FRONTEND_URL`. |
| `APP_UPDATE_MESSAGE` | Short text shown in the Android update dialog. |

### Web (`apps/frontend/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API origin including `/api/v1`, no trailing slash. |
| `GOOGLE_CLIENT_ID` | Same Web client ID as the backend. It is public. |

## API overview

Base path: `/api/v1`. Responses use `{ success, message, data }`. Everything except the auth routes and `GET /app/version` needs an `Authorization: Bearer <access token>` header.

| Area | Routes |
| --- | --- |
| Auth | `POST /register`, `/login`, `/verify-email`, `/google-login`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password` |
| App | `GET /app/version` (public) |
| Messes | `POST /mess`, `GET /mess`, `GET /mess/:mess_id`, `GET /mess/invitations`, `POST /mess/accept-invitation` |
| Members | `POST /mess/:mess_id/invitations`, `GET /mess/:mess_id/members`, `PATCH` and `DELETE /mess/:mess_id/members/:member_user_id` |
| Transactions | `POST /mess/:mess_id/cashin`, `/cashout`, `GET /all-transactions`, `/total-balance`, `/monthly-cash-out`, `PATCH /:tid/update-transaction`, `GET` and `DELETE /:tid` |
| Dues | `GET /mess/:mess_id/due`, `/due/history`, `POST /mess/:mess_id/due/clear` |
| Meals | `POST` and `GET /mess/:mess_id/meals`, `GET /meals/total`, `/meals/rate`, `PATCH` and `DELETE /meals/:meal_id` |
| Summary | `GET /mess/:mess_id/summary` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API with auto-reload |
| `npm run dev:frontend` | Web app dev server |
| `npm start` | API without auto-reload (production) |
| `npm test` | Backend tests (Jest) |
| `npm run lint` / `npm run format:check` | ESLint and Prettier |
| `npm run db:up` / `npm run db:down` | Start or stop the local database |
| `npm run prisma:studio` | Browse the database |

## Deployment notes

- Run `npx prisma migrate deploy` against the production database before (or as part of) each API release. Set both `DATABASE_URL` and `DIRECT_URL` on the host.
- The web build needs `VITE_API_URL` at build time.
- To ship an Android update, upload the signed APK somewhere with a direct HTTPS link, then raise `APP_LATEST_VERSION_CODE` and set `APP_APK_URL`. Raise `APP_MIN_VERSION_CODE` only when older versions must update.

## License

ISC. See `package.json`.
