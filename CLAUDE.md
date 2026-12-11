# CLAUDE.md — hacktive-fe-web (wondr SubSync Ops Portal)

Instruksi wajib untuk AI dan kontributor sebelum mengubah kode. Cara menjalankan ada di
[`README.md`](README.md). PRD asli ada di [`AI/prompt_instruksi_fe_web_wondr_subsync.md`](AI/prompt_instruksi_fe_web_wondr_subsync.md).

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
├── lib/          axios (JWT + refresh), query-client, money, date (WIB), errors, constants (RBAC), pagination, csv
├── types/        database.types (enum = CHECK Oracle), feature.types (DTO)
├── stores/       useAuthStore (sesi), useUiStore (sidebar, toast)
├── components/   ui/ (Button, Form, Badge, Card, DataTable, Menu, Modal, Feedback) + layout/ (AppShell, nav)
├── routes/       router, ProtectedRoute, RoleGuard
├── auth/         login admin
├── billers/      daftar biller, form tambah/ubah, modal status (maintenance manual/terjadwal)
├── transactions/ Batch Analytics, Retry Queue + inspect drawer
├── dashboard/    API /admin/dashboard/*, halaman Insiden Biller, HealthBits
└── scheduler/    status job (dipakai timeline biller)
```

- `*.api.ts` = HTTP saja; `*.queries.ts` = TanStack Query (cache, polling, invalidasi);
  `pages/` = container; `components/ui` = tampilan murni.
- Server state hanya di TanStack Query. Zustand hanya sesi + UI. Pilih field Zustand satu per satu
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
- **`cn()` tidak men-dedupe class Tailwind.** Jangan mengandalkan override class yang bertabrakan.

## Komponen yang harus dipakai ulang

| Kebutuhan | Pakai |
| --- | --- |
| Dropdown | `Select` dari `components/ui/Form` (custom listbox, keyboard, bukan `<select>` native) |
| Pencarian | `SearchInput` (debounce 300 ms) |
| Tab / periode | `Segmented` |
| Menu aksi baris | `RowMenu` dari `components/ui/Menu` |
| Tabel + pagination bernomor | `DataTable` (`meta`, `pageNoun`, `onLimitChange`). Slot halaman tetap (7 desktop / 5 HP) agar panah tidak bergeser; ukuran awal `defaultPageSize()` = 5 di HP, 10 di desktop |
| Ekspor | `exportCsv` / `exportXls` / `exportPdf` dari `lib/report.ts` (header logo wondr, footer pencetak + waktu WIB; CSV via `toCsv` dengan pengaman formula injection) |
| Kalender rentang | `RangeCalendar` dari `components/ui/RangeCalendar` (bukan `<input type="date">`) |
| Badge kesehatan / settlement / latensi | `dashboard/components/HealthBits.tsx` |

## Data real-time

Tidak ada tombol "Muat ulang". Data diperbarui lewat `refetchInterval`:
overview 15 dtk, biller-health 10 dtk, retry queue + billers 30 dtk, scheduler 30 dtk
(`LIVE_MS` di `dashboard.queries.ts`). Mutasi meng-invalidasi key terkait + `dashboardKeys.all`.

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
4. Halaman baru: route di `src/routes/index.tsx` (bungkus `guarded(permission, …)`) + menu di `components/layout/nav.ts`.

## Verifikasi sebelum selesai

```bash
npm run typecheck && npm run lint && npm test && npm run build
# BE
cd ../hacktive-be-core && npx tsc --noEmit
```
