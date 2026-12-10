# wondr SubSync — Frontend Web (`hacktive-fe-web`)

Web portal for **wondr SubSync** (Smart Recurring & Subscription Hub by BNI). It talks to the
REST API in [`../hacktive-be-core`](../hacktive-be-core) (`/api/v1`).

One app, two areas:

| Area | Path | Login | Who |
| --- | --- | --- | --- |
| **Ops Portal** (admin) | `/admin/*` | `POST /auth/admin/login` (username + password) | `ADMIN_OPS`, `ADMIN_BIZ`, `SUPER_ADMIN` |
| **Web Nasabah** (customer) | `/app/*` | `POST /auth/customer/login` (email + password) | Customer |

Biometric enrollment and challenge-response signing are **mobile-only**. The web shows
`isBiometricVerified` as a read-only badge ("Terverifikasi via wondr Mobile") and never calls
`/auth/biometrics/*` or `POST /subscriptions`.

## Tech stack

- React 19 + TypeScript + Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`), design tokens in `src/index.css` (`@theme`)
- TanStack Query (server state), Zustand (session + UI state only), Axios (JWT + silent refresh)
- React Router 7, Zod 4 (client validation), decimal.js (money), Recharts, lucide-react

## Quick start (local)

Requirements: Node 20+, a running backend on `http://localhost:3000`.

```bash
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:3000/api/v1
npm install
npm run dev                 # http://localhost:5173
```

Seeded accounts from the backend (`npm run db:seed` in `hacktive-be-core`), password `Password123!`:

| Role | Login |
| --- | --- |
| ADMIN_OPS | `budi.ops` |
| ADMIN_BIZ | `sari.biz` |
| Customer | `dimas.aditya@gmail.com`, `ratna.sari@gmail.com` |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Typecheck (`tsc -b`) + production build to `dist/` |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint |
| `npm test` | Money utility self-check (`src/lib/money.selfcheck.ts`) |
| `npm run preview` | Serve the built `dist/` |

## Docker (multi-arch: linux/amd64 + linux/arm64)

The image is a multi-stage build: `node:20-alpine` builds, `nginx:alpine` serves (SPA fallback,
gzip, immutable cache for `/assets`). `VITE_API_BASE_URL` is a **build arg**, because Vite inlines
`VITE_*` variables at build time.

```bash
# Local run on http://localhost:3001 (port is in the backend ALLOWED_ORIGINS)
docker compose up --build

# Multi-platform build and push
docker buildx create --use --name subsync-builder   # once
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --build-arg VITE_API_BASE_URL=https://api.example.com/api/v1 \
  -t <registry>/subsync-fe-web:latest \
  --push .
```

## Project structure

The feature folders mirror `hacktive-be-core/src/<feature>/`.

```text
src/
├── lib/            axios.ts (JWT + 401 refresh queue), query-client.ts, money.ts, date.ts (WIB), errors.ts, constants.ts (RBAC)
├── types/          api.types.ts (envelopes), database.types.ts (tables + CHECK enums), feature.types.ts (DTOs)
├── stores/         useAuthStore (persisted session), useUiStore (mobile nav, toasts)
├── components/
│   ├── ui/         Button, Form (Field/Input/Select/Segmented/Toggle), Badge, Card/KpiCard, DataTable, Modal/Drawer, Feedback (Skeleton/Empty/Error/Toaster)
│   └── layout/     AppShell (sidebar, topbar, mobile drawer), nav.ts, Logo
├── routes/         router + ProtectedRoute + RoleGuard
├── auth/           login (admin + customer), logout, /auth/me
├── billers/        catalog, create/edit form (live regex tester), maintenance circuit breaker
├── transactions/   batch dashboard, retry queue + inspect drawer, audit trail, customer history + e-receipt
├── scheduler/      job status (05:00 / 05:15 WIB) + manual trigger
├── notifications/  admin & customer inbox, send (ops), H-X / Silent Auto-Debit preferences
├── analytics/      FBI executive dashboard, biller performance, mandate KPIs, CSV export
├── subscriptions/  customer home, mandates, mandate detail (pause/resume/terminate), bill calendar
└── accounts/       customer source-of-funds accounts
```

## Conventions

- **Money**: the API sends 2-decimal strings (`"54990.00"`). Use `src/lib/money.ts`
  (`formatIDR`, `sumMoney`, `addMoney`). Never use `+ - * /` or `parseFloat` on money.
  `moneyToChartNumber` exists only to feed Recharts.
- **Dates**: display in WIB through `src/lib/date.ts`.
- **Errors**: every axios error becomes an `ApiError` (`code`, `message`, `details`, `requestId`).
  Mutation errors appear in the global toast. Query errors render `<ErrorState>` with the
  `requestId` and a *Coba Lagi* button.
- **RBAC**: `PERMISSIONS` in `src/lib/constants.ts` mirrors `requireAdminRole(...)` in the backend
  routes. It filters the sidebar, guards routes, and hides action buttons. The backend is still the
  authority.
- **State**: server data lives only in TanStack Query. Zustand holds the session and UI state only.

## Design

Tokens and layouts follow the Figma file *Wondr-Subsyn* (section **Web-admin**): Plus Jakarta Sans,
wondr orange `#f15a24`, lime `#deee59` for the active state, teal `#70e1e5` for the primary action,
20px card radius, and pill buttons. The UI is responsive: there is a sidebar on desktop. Mobile gets
a drawer, card-based tables, and a bottom sheet for modals.
