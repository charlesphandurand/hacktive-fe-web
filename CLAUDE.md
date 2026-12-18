# CLAUDE.md — hacktive-fe-web (wondr SubSync Ops Portal)

Instruksi wajib untuk AI dan kontributor sebelum mengubah kode. Cara menjalankan ada di
[`README.md`](README.md). Ringkasan PRD ada di bagian akhir file ini (PRD asli sudah dilebur ke sini).

## Ruang lingkup

- Web ini **khusus admin** (`ADMIN_OPS`, `ADMIN_BIZ`, `SUPER_ADMIN`). Fitur nasabah ada di wondr Mobile.
- Menu hanya 4: **Batch Analytics** (`/admin/batch`), **Biller & Jadwal** (`/admin/billers`),
  **Retry Queue** (`/admin/retry-queue`), **Insiden Biller** (`/admin/incidents`).
  Jangan menambah menu lain tanpa permintaan. Halaman **Profil & Pengguna** (`/admin/profile`) dibuka dari
  blok user (header/sidebar), bukan menu.
- Biometrik hanya di mobile. Jangan memanggil `/auth/biometrics/*` atau `POST /subscriptions`.

## Sumber kebenaran

1. **Kontrak API ada di kode BE** (`../hacktive-be-core`):
   - Route + role: `src/<feature>/<feature>.route.ts`
   - Payload + DTO: `src/<feature>/<feature>.model.ts` (Zod + interface `*DTO`)
   - Envelope: `lib/response.ts`; spesifikasi naratif: `.requirements/*.md`
2. **Desain**: Figma *Wondr-Subsyn* (`Ia8JThUTFs2Wu2rIbZhyGf`), section `Web-admin`.
   Frame utama: `133:113` batch, `133:2799` biller, `141:2` modal maintenance, `133:1062` retry queue,
   `133:1582` insiden, `133:1887` inspect drawer. Token ada di `src/index.css` (`@theme`).

## Struktur & lapisan

```text
src/
├── lib/          axios (Bearer + silent refresh 401), query-client, money, date (WIB), errors, constants (RBAC),
│                 pagination, csv, report (ekspor), useDraft
├── types/        database.types (enum = CHECK Oracle), feature.types (DTO)
├── stores/       useAuthStore (sesi; persist hanya `admin`), useUiStore (sidebar, toast) — Zustand + immer
├── components/   atomic design (lihat di bawah)
│   ├── atoms/      Button, Badge/StatusBadge, Logo, cn
│   ├── molecules/  Form (Field, Input, Textarea, Select, Segmented, SearchInput), Card/KpiCard,
│   │               Feedback (Skeleton, EmptyState, ErrorState, Toaster), Menu (RowMenu), RangeCalendar
│   ├── organisms/  DataTable + Pagination, Overlay (Modal, Drawer)
│   └── templates/  AppShell + PageHeader, nav
├── routes/       router (`react-router` v7, bukan `react-router-dom`), guards (ProtectedRoute, RoleGuard)
├── test/         setup Vitest + `renderWithProviders`/`loginAs` (render.tsx)
├── auth/         login admin
├── billers/      daftar biller, form tambah/ubah, modal status (maintenance manual/terjadwal)
├── transactions/ Batch Analytics, Retry Queue + inspect drawer
├── dashboard/    API /admin/dashboard/*, halaman Insiden Biller, HealthBits
├── scheduler/    status job + `timeline.ts` (status tahap kartu "Pengiriman batch harian" per tanggal WIB)
├── notifications/ API inbox admin + NotificationBell (navbar)
└── admin-users/  profil sendiri + kelola admin (SUPER_ADMIN)
```

- `*.api.ts` = HTTP saja; `*.queries.ts` = TanStack Query (cache, polling, invalidasi);
  `pages/` = container; `components/` = tampilan murni (tanpa fetch). Pengecualian: `templates/AppShell`
  memegang sesi (`useMe`, logout) + badge menu dan memasang `notifications/components/NotificationBell`.
- **Atomic design**: atom tidak mengimpor apa pun selain atom lain; molecule = atom + sedikit state;
  organism = gabungan molecule (bagian layar utuh); template = kerangka halaman (AppShell);
  page = `<feature>/pages/*` yang mengisi template dengan data. Komponen khusus satu fitur tetap di
  `<feature>/components/` (mis. `HealthBits`, `BillerStatusModal`). Impor hanya boleh ke level yang
  sama atau lebih rendah.
- Server state hanya di TanStack Query. Zustand hanya sesi + UI (middleware `immer`; update lewat mutasi draft). Pilih field Zustand satu per satu
  (`useAuthStore((s) => s.admin?.role)`), jangan ambil seluruh store.

## Aturan wajib

- **Uang**: string 2 desimal dari API. Pakai `src/lib/money.ts`. Dilarang `parseFloat` atau `+ - * /`
  pada nilai uang. Recharts: `toDecimal(v).toNumber()` hanya untuk grafik.
- **Tanggal**: tampil dalam WIB lewat `src/lib/date.ts`.
- **RBAC**: `PERMISSIONS` di `src/lib/constants.ts` harus sama dengan `requireAdminRole(...)` di BE.
  `SUPER_ADMIN` selalu lolos. Permission saat ini: `dashboard:view`, `billers:view`, `billers:write`,
  `billers:status`, `transactions:ops`, `scheduler:view`, `users:manage` (SUPER_ADMIN saja).
- **Error**: teks untuk user dibuat oleh `describeError()` (`src/lib/errors.ts`): judul singkat +
  satu kalimat langkah berikutnya. Pesan mentah BE tidak ditampilkan. Kode BE baru → tambah di map `COPY`.
- **4 state per widget**: loading (`Skeleton`), empty (`EmptyState`), error (`ErrorState`), success.
- **Abort**: GET lewat TanStack Query (`signal` diteruskan ke axios). Event listener di `useEffect` didaftarkan dengan
  `{ signal }` dari `new AbortController()`, cleanup cukup `ac.abort()`. Mutasi tidak di-abort.
- **Input uang**: `inputMode="decimal"` + buang karakter selain angka, `.`, `,` (bukan `type="number"` yang menerima `e`).
- **`cn()` tidak men-dedupe class Tailwind.** Jangan mengandalkan override class yang bertabrakan.
- **Test**: Vitest + Testing Library (`npm test`; setup di `src/test/setup.ts`). Satu file `<Komponen>.test.tsx`
  per komponen, di samping source. Pola AAA: tiap `it` diberi komentar `// Arrange`, `// Act`, `// Assert`.
  Query lewat role/label (bukan class); interaksi pakai `userEvent`. Test halaman me-mock `*.api.ts` via `vi.mock`
  (hook query tetap asli) dan render lewat `renderWithProviders` dari `src/test/render.tsx`.

## Komponen yang harus dipakai ulang

| Kebutuhan | Pakai |
| --- | --- |
| Dropdown | `Select` dari `components/molecules/Form` (custom listbox, keyboard, bukan `<select>` native; `dropUp` bila di dasar kartu) |
| Pencarian | `SearchInput` (debounce 300 ms) |
| Tab / periode | `Segmented` |
| Menu aksi baris | `RowMenu` dari `components/molecules/Menu` |
| Tabel + pagination bernomor | `DataTable` (`meta`, `pageNoun`, `onLimitChange`). Slot halaman tetap (7 desktop / 5 HP) agar panah tidak bergeser; ukuran awal `defaultPageSize()` = 5 di HP, 10 di desktop |
| Ekspor | `exportCsv` / `exportXls` / `exportPdf` dari `lib/report.ts` (header logo wondr, footer pencetak + waktu WIB; CSV via `toCsv` dengan pengaman formula injection) |
| Filter / pencarian / draft form yang bertahan saat pindah halaman | `useDraft(key, initial)` dari `lib/useDraft.ts` (sessionStorage, dihapus saat logout; jangan untuk password) |
| Kalender (rentang / satu tanggal) | `RangeCalendar` dari `components/molecules/RangeCalendar` (`single` + `min`/`max`; bukan `<input type="date">` / `datetime-local`) |
| Badge kesehatan / settlement / latensi | `dashboard/components/HealthBits.tsx` |

## Data real-time

Tidak ada tombol "Muat ulang". Data diperbarui lewat `refetchInterval`:
overview + retry queue 15 dtk, biller-health + insiden 10 dtk, billers + notifikasi 30 dtk, scheduler 30 dtk
(5 dtk selama ada job berjalan / `activeLocks`; `LIVE_MS` di `dashboard.queries.ts`). Semua GET meneruskan
`signal` TanStack Query ke axios (request basi dibatalkan saat unmount / ganti key). Mutasi meng-invalidasi key terkait + `dashboardKeys.all`.

## Fitur backend yang dipakai FE (dibuat di sesi ini, belum di-commit di repo BE)

- `GET /admin/dashboard/overview?fromDate&toDate&category` — KPI, tren harian, kategori, top 5 biller.
- `GET /admin/dashboard/biller-health` — latensi p95, health, settlement per biller.
- `GET /admin/dashboard/billers/:id/incident` — seri latensi, dampak antrean, log kejadian.
- `GET /admin/transactions/retry-queue/summary` + filter `reason`, `billerId`, `search`.
- `PATCH /admin/billers/:id/status` menerima `{status, reason?, note?, reactivateAt?}`.
- `DELETE /admin/billers/:id` = soft delete (status `INACTIVE`), baris + riwayat tetap ada.
- Bell navbar memakai `GET /admin/notifications`, `PATCH /admin/notifications/:id/read`, `PATCH /admin/notifications/read-all` (`src/notifications/`).
- `/admin/users` (modul `src/admin-users/`, kolom = `ADMIN_USERS`): `GET`/`POST` dan `PATCH /:adminId` (fullName, role, status) khusus SUPER_ADMIN;
  `PATCH /me` (fullName, email) dan `PATCH /me/password` untuk semua admin. Suspend mencabut refresh token admin itu.
  Admin tidak bisa mengubah peran/status dirinya (`CANNOT_CHANGE_OWN_ACCESS`).
- Cron tiap menit (`SCHEDULER_ENABLED=true`) mengaktifkan kembali biller MAINTENANCE yang
  `REACTIVATE_AT`-nya sudah lewat. Kolom baru dari migrasi `1733400000000-BillerMaintenanceSchedule`.

**Latensi adalah simulasi**: nilai p95 dihitung BE dari hash kode biller + jitter, bukan dari
panggilan nyata. Health: `WASPADA` jika > 400 ms atau error ≥ 5%; `DEGRADED` jika error ≥ 15%
(min. 3 transaksi) atau ≥ 3 timeout. Settlement `TERTUNDA` saat degraded, `DITUNDA` saat tidak aktif.

## Menambah endpoint / halaman

1. Tipe DTO di `src/types/feature.types.ts` (atau `<feature>.types.ts`).
2. Fungsi di `<feature>.api.ts` (`getData`, `getPage`, `sendData` dari `lib/axios.ts`).
3. Hook di `<feature>.queries.ts`; invalidasi key terkait setelah mutasi.
4. Halaman baru: route di `src/routes/index.tsx` (bungkus `guarded(permission, …)`) + menu di `components/templates/nav.ts`.

## Verifikasi sebelum selesai

```bash
npm run typecheck && npm run lint && npm test && npm run build
# BE
cd ../hacktive-be-core && npx tsc --noEmit
```

## Ringkasan PRD (asal: `AI/prompt_instruksi_fe_web_wondr_subsync.md`, sudah dihapus)

- **Peran**: Ops Portal internal BNI untuk katalog biller (CRUD + maintenance/circuit breaker), monitoring
  batch debit harian WIB + retry queue (timeout `504`), status scheduler, notifikasi operasional, dan
  dashboard Fee-Based Income + ekspor. Portal nasabah tidak dibuat (lihat Ruang lingkup).
- **Biometrik**: tidak ada WebAuthn/enrolment di web. `isBiometricVerified` hanya badge read-only
  ("Terverifikasi via wondr Mobile"). Login web = username/email + password, JWT `accessToken` 15 menit
  + rotasi refresh token di cookie httpOnly (BE mendeteksi reuse). `accessToken` hanya di memori; 401 →
  satu refresh bersama lalu request diulang; refresh ditolak 401/403 → `/login?expired=1`, 429/5xx/jaringan → sesi tetap + `ErrorState` (`lib/axios.ts`).
- **Desain**: 100% mengikuti Figma wondr by BNI (teal gelap/cerah, aksen oranye/coral, latar off-white,
  badge semantik `ACTIVE`, `PAUSED`, `MAINTENANCE`, `SUCCESS`, `FAILED`, `RETRY_QUEUE`). Responsif penuh:
  desktop = sidebar + tabel multi-kolom; HP = drawer + kartu pengganti tabel + kontrol ramah sentuh.
- **Stack**: React 19 + Vite, Tailwind v4 (`@tailwindcss/vite`, token di `@theme`), `lucide-react`,
  `recharts`, Axios, TanStack Query, Zustand (`immer` + `persist`), `react-router` v7, Vitest + Testing Library, Zod (validasi form sebelum request, termasuk uji live
  `regexValidator` biller).
- **Docker** (multi-arch `linux/amd64` + `linux/arm64`): `Dockerfile` multi-stage `node:20-alpine` →
  `nginx:alpine`, `VITE_API_BASE_URL` di-inject saat build; `docker/nginx/` berisi SPA fallback
  (`try_files $uri $uri/ /index.html`), gzip, cache aset statis; `.dockerignore` mengabaikan
  `node_modules`, `dist`, `.git`, `.env*` (kecuali `.env.example`); `docker-compose.yml` mandiri pada port
  yang ada di `ALLOWED_ORIGINS` BE.
- **Penamaan**: field mengikuti JSON BE (camelCase dari kolom Oracle: `billerCode`, `displayName`,
  `billingNature` `'FIXED' | 'DYNAMIC'`, `fixedAmount`, `bniFee`, `merchantFee`, `regexValidator`,
  `endpointUrl`, `mandateId`, `customerRefNumber`, `responseCode`, `failureReason`, `retryCount`,
  `idempotencyKey`, `executedAt`, dst.). Union type = `CHECK` Oracle: role `ADMIN_OPS | ADMIN_BIZ |
  SUPER_ADMIN`; biller `ACTIVE | MAINTENANCE | INACTIVE`; mandat `ACTIVE | PAUSED | TERMINATED`;
  transaksi `PENDING | SUCCESS | FAILED | RETRY_QUEUE`; kategori notifikasi `SUBSCRIPTION | TRANSACTION |
  SECURITY | OPERATIONS | SYSTEM | PROMO`.
- **Envelope**: sukses `{ success: true, message, data, meta?: { page, limit, total, totalPages } }`;
  error `{ success: false, error: { code, message, details[], requestId } }`. `ErrorState` menampilkan
  `requestId` sebagai kode referensi + tombol *Coba Lagi*.
- **Prinsip**: SOLID (pisah `*.api.ts` / `*.queries.ts` / komponen murni / `pages/`; props generik
  untuk tabel, filter, modal, field), DRY (satu `DataTable`, satu Toaster), RBAC pada menu dan tombol aksi.
