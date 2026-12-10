# Rangkuman Pekerjaan — FE Web wondr SubSync

Tanggal: 10 Desember 2026. Sumber instruksi: [`prompt_instruksi_fe_web_wondr_subsync.md`](prompt_instruksi_fe_web_wondr_subsync.md).

## Status verifikasi

| Cek | Hasil |
| --- | --- |
| `npm run typecheck` | 0 error |
| `npm run build` | sukses (chunk per halaman, lazy route) |
| `npm run lint` | 0 error |
| `npm test` (self-check money.ts) | OK |
| `docker compose up --build` | belum dijalankan di sesi ini |
| Uji klik manual di browser | belum (lihat bagian "Belum dicek") |

## Yang dikerjakan

### 1. Sumber kontrak
- Kontrak API dibaca langsung dari kode BE (`src/*/*.route.ts`, `*.model.ts`, `lib/response.ts`),
  bukan hanya dari `.requirements/`. Endpoint, method, query, dan payload mengikuti kode tersebut.
- Desain diambil dari Figma *Wondr-Subsyn*, section **Web-admin**. Layar yang dipakai: login,
  w01 batch analytics, biller list, form tambah biller (normal dan error), toast sukses, modal
  maintenance, w03 retry queue, w04 incident, dan w05 inspect drawer.

### 2. Infrastruktur
- Tailwind v4 via `@tailwindcss/vite`. Token desain ada di `src/index.css` (`@theme`): warna,
  font Plus Jakarta Sans, radius, dan shadow.
- Dependensi baru: `tailwindcss`, `@tailwindcss/vite`, `react-router-dom`, `zod`, `decimal.js`,
  `recharts`, `lucide-react`.
- Docker: `Dockerfile` (multi-stage node:20-alpine lalu nginx:alpine, mendukung amd64/arm64),
  `docker/nginx/default.conf` (SPA fallback, gzip, cache aset), `docker-compose.yml` (port 3001),
  `.dockerignore`, dan `.env.example`.

### 3. Fondasi (`src/lib`, `src/types`, `src/stores`, `src/components`)
- `axios.ts`: menyisipkan Bearer token. Saat 401, satu antrean refresh dipakai bersama
  (rotasi refresh token sekali pakai). Jika refresh gagal, sesi dihapus dan user diarahkan ke
  `/login?expired=1`.
- `errors.ts`: envelope error BE diubah menjadi `ApiError` (code, message, details, requestId).
- `money.ts`: decimal.js + format id-ID (`Rp 54.990,00`, `Rp4,98 M`). Ada self-check.
- `date.ts`: semua tampilan memakai zona WIB (Asia/Jakarta).
- `constants.ts`: matriks RBAC `PERMISSIONS`, cermin dari `requireAdminRole` di BE.
- Komponen UI: DataTable (paginasi meta, sort, search debounce, skeleton, empty, error, fallback
  kartu di mobile), Modal (bottom sheet di mobile), Drawer, Toaster, KpiCard, Segmented, Toggle.

### 4. Modul fitur
| Modul | Halaman | Endpoint |
| --- | --- | --- |
| auth | Login admin/nasabah, logout, /me | `/auth/admin/login`, `/auth/customer/login`, `/auth/refresh`, `/auth/logout`, `/auth/me` |
| transactions | Batch Analytics, Retry Queue + Inspect Drawer + retry massal, Audit, Riwayat + E-Receipt | `/admin/transactions/*`, `/transactions*` |
| billers | Katalog, form tambah/ubah (uji regex live), circuit breaker Maintenance, soft delete | `/admin/billers*` |
| scheduler | Status cron, riwayat run, trigger manual dengan targetDate | `/admin/scheduler/*` |
| notifications | Inbox admin/nasabah, tandai dibaca, kirim (ops), preferensi H-X / Silent Auto-Debit | `/admin/notifications*`, `/notifications*` |
| analytics | KPI FBI, tren, kategori, performa biller, KPI mandat, ekspor CSV | `/admin/analytics/*` |
| subscriptions | Ringkasan nasabah, daftar mandat, detail (jeda/lanjut/hentikan), kalender | `/subscriptions*` |
| accounts | Kartu rekening sumber dana | `/accounts/me` |

## Keputusan & penyimpangan dari prompt

- **Dua area dalam satu app.** Endpoint subscriptions/accounts/customer-transactions hanya untuk
  actor `CUSTOMER` (`requireCustomer`). Karena itu modul tersebut tampil di area `/app` (Web
  Nasabah), bukan di portal admin.
- **Tanpa pendaftaran mandat di web.** `POST /subscriptions` wajib `biometricAuth`, jadi fitur ini
  tidak dibuat. Status biometrik hanya ditampilkan sebagai badge read-only.
- **Edit biller.** BE tidak punya `GET /admin/billers/:id`, jadi form edit mencari biller di 100
  data pertama katalog (ditandai `shortcut:` di `billers.queries.ts`).
- **Status awal biller.** `POST /admin/billers` tidak menerima `status`. Jika status awal
  "Maintenance", FE langsung memanggil `PATCH /:id/status` setelah create.
- **Ikon.** Ikon memakai `lucide-react` (sesuai prompt), bukan aset SVG dari Figma.
- **Data simulasi Figma.** Latensi p95, settlement, dan halaman insiden w04 tidak punya endpoint
  BE. Bagian ini tidak dibuat; status biller memakai circuit breaker Maintenance yang ada di BE.
- **Struktur file.** File nginx ada di `docker/nginx/default.conf` (sesuai pohon folder di prompt),
  bukan `nginx.conf` di root. Tipe DTO per fitur digabung dalam satu file
  `types/feature.types.ts`.
- **Tidak ada SUPER_ADMIN di seed BE.** RBAC sudah mendukung SUPER_ADMIN, tetapi belum bisa dites
  tanpa akun tersebut.

## Belum dicek

- Uji end-to-end di browser untuk tiap role (ADMIN_OPS, ADMIN_BIZ, nasabah).
- Build image Docker dan buildx multi-platform.
- Bentuk data nyata `businessDateWib` dan `effectiveDueDate`. Diasumsikan berformat `YYYY-MM-DD`.

## Menyalakan BE (10 Des 2026)

- **Bug BE diperbaiki:** `hacktive-be-core/docker/oracle/init/01_schema.sql`. Image `-lite` tidak punya
  tablespace `USERS` di FREEPDB1, sehingga `CREATE USER SUBSYNC ... DEFAULT TABLESPACE USERS` gagal
  (`ORA-00959`). Akibatnya semua tabel terbuat di schema SYS dan login BE gagal (`ORA-01017`).
  Perbaikan: klausa tablespace dihapus. Grant `UNLIMITED TABLESPACE` sudah mencukupi.
- **Init script tidak jalan otomatis.** Image `-lite` tidak menjalankan `/opt/oracle/scripts/setup`
  saat boot pertama. Jalankan script secara manual:
  ```bash
  docker exec subsync-oracle-free-lite bash -c "sqlplus -s 'sys/ChangeMeOracleSys123!@localhost:1521/FREE' as sysdba @/opt/oracle/scripts/setup/01_schema.sql </dev/null"
  ```
  Di Git Bash, tambahkan `MSYS_NO_PATHCONV=1` di depan perintah.
- **Smoke test** (curl, token asli): endpoint ops, biz, dan nasabah mengembalikan 200. OPS ke
  analytics mengembalikan 403 (sesuai RBAC). CORS untuk `http://localhost:5173` OK.
