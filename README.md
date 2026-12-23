# wondr SubSync — Ops Portal Admin (`hacktive-fe-web`)

Portal web internal BNI untuk **wondr SubSync** (Smart Recurring & Subscription Hub). Berbicara
dengan REST API [`../hacktive-be-core`](../hacktive-be-core) (`/api/v1`). Khusus admin:
`ADMIN_OPS`, `ADMIN_BIZ`, `SUPER_ADMIN`.

| Menu | Isi |
| --- | --- |
| **Batch Analytics** | KPI, tren sukses vs gagal, distribusi kategori, top 5 biller. Filter hari ini / 7 / 30 hari / rentang + kategori, ekspor CSV, data live |
| **Biller & Jadwal** | Daftar biller (mandat, transaksi hari ini, latensi p95, settlement, success rate, status), tambah/ubah biller, maintenance manual atau terjadwal |
| **Retry Queue** | Transaksi gagal per alasan (timeout, saldo, referensi), retry satuan/massal, inspect |
| **Insiden Biller** | Biller bermasalah: latensi, dampak antrean, log kejadian, hold batch |

Aturan kode dan ringkasan PRD ada di [`CLAUDE.md`](CLAUDE.md). Sequence diagram alur FE
(7 tab) ada di [`docs/demo/sequence-diagram.drawio`](docs/demo/sequence-diagram.drawio); buka di app.diagrams.net atau ekstensi Draw.io VS Code.

Versi live: https://hacktive-fe-web.vercel.app

## Struktur repo

```text
hacktive-fe-web/
├── src/
│   ├── main.tsx               entry: mount React, aktifkan stylesheet font
│   ├── App.tsx                QueryClientProvider + RouterProvider + Toaster
│   ├── index.css              token desain Tailwind v4 (@theme) dari Figma
│   ├── lib/                   helper lintas fitur (tanpa UI)
│   │   ├── axios.ts           instance API: Bearer token, 1x silent refresh saat 401, logout hanya saat refresh 401/403
│   │   ├── query-client.ts    default TanStack Query (retry hanya 5xx/jaringan) + toast error mutasi global
│   │   ├── constants.ts       PERMISSIONS per peran (sama dengan requireAdminRole di BE)
│   │   ├── money.ts           hitung & format uang berbasis string 2 desimal (tanpa float)
│   │   ├── date.ts            format tanggal WIB
│   │   ├── errors.ts          describeError(): kode error BE → judul + langkah untuk user
│   │   ├── pagination.ts      nomor halaman
│   │   ├── csv.ts, report.ts  ekspor CSV / XLS / PDF (anti formula injection)
│   │   ├── useDraft.ts        simpan filter & draft form di sessionStorage
│   │   ├── useIsMobile.ts     deteksi lebar layar
│   │   └── *.selfcheck.ts     self-check money, pagination, csv (dijalankan npm test)
│   ├── types/                 tipe DTO & enum (= CHECK Oracle)
│   ├── stores/                Zustand: useAuthStore (sesi), useUiStore (sidebar, toast)
│   ├── routes/
│   │   ├── index.tsx          daftar route, lazy load halaman, errorElement
│   │   └── guards.tsx         ProtectedRoute (wajib login), RoleGuard (cek permission)
│   ├── components/            komponen bersama, atomic design
│   │   ├── atoms/             Button, Badge/StatusBadge, Logo, cn
│   │   ├── molecules/         Form (Field, Input, Select, Segmented, SearchInput), Card/KpiCard,
│   │   │                      Feedback (Skeleton, EmptyState, ErrorState, Toaster), Menu, RangeCalendar
│   │   ├── organisms/         DataTable + pagination, Overlay (Modal, Drawer)
│   │   └── templates/         AppShell (sidebar, header, sesi), nav.ts (4 menu)
│   ├── auth/                  login admin (auth.api, auth.queries, auth.schema Zod, LoginPage)
│   ├── billers/               daftar biller, form tambah/ubah, modal status maintenance (manual/terjadwal)
│   ├── transactions/          BatchPage (Batch Analytics), RetryQueuePage (retry satuan/massal + inspect)
│   ├── dashboard/             API dashboard, IncidentPage, HealthBits (badge latensi/settlement)
│   ├── scheduler/             status job + timeline.ts (tahap kartu "Pengiriman batch harian")
│   ├── notifications/         API inbox admin + NotificationBell di navbar
│   ├── admin-users/           ProfilePage: profil sendiri, ganti password, kelola admin (SUPER_ADMIN)
│   └── test/                  setup Vitest + renderWithProviders / loginAs
├── docs/demo/                 sequence diagram, screenshot & video E2E, log API, contoh ekspor
├── docker/nginx/default.conf  SPA fallback, gzip, cache aset statis
├── scripts/
│   ├── dev-stack.mjs          npm run stack: Oracle + DB + BE + FE sekaligus
│   └── mvp-audit.mjs          npm run audit: cek vercel.json, struktur, .env.example, manifest
├── public/                    favicon & ikon
├── Dockerfile                 build multi-stage node:20-alpine → nginx:alpine
├── docker-compose.yml         jalankan FE di port 3001
├── vercel.json                SPA rewrite + header keamanan (CSP)
└── CLAUDE.md                  aturan kode untuk kontributor/AI
```

Pola tiap folder fitur:

- `<fitur>.api.ts`: panggilan HTTP saja.
- `<fitur>.queries.ts`: hook TanStack Query (cache, polling, invalidasi setelah mutasi).
- `pages/`: halaman yang mengambil data.
- `components/`: tampilan murni tanpa fetch.
- `*.test.tsx`: test di samping file yang dites.

## Prasyarat

- **Docker Desktop** menyala ("Engine running").
- **Node.js 20+**.
- Folder `hacktive-be-core` bersebelahan dengan folder ini:

```text
final-project-kelompok-6/
├── hacktive-be-core/   backend (port 3000)
└── hacktive-fe-web/    frontend (port 5173)
```

## Menjalankan — cara cepat (disarankan)

Dari folder `hacktive-fe-web`:

```bash
npm install
npm run stack -- --bulk
```

Script ini: menyalakan container Oracle `subsync-oracle-free-lite` (unduh image ±2,7 GB saat pertama),
menunggu `healthy`, membuat `.env` BE, menjalankan `db:setup` (user DB + migrasi + seed dasar),
mengisi ulang data uji (`--bulk`), lalu menyalakan BE dan FE. Buka **http://localhost:5173**.
**Ctrl+C** mematikan BE dan FE; Oracle tetap menyala.

| Perintah | Kegunaan |
| --- | --- |
| `npm run stack` | Nyalakan semua tanpa reset data uji |
| `npm run stack -- --bulk` | Nyalakan semua + reset data uji (tanggal relatif ke hari ini) |
| `npm run stack -- --setup-only` | Hanya siapkan Oracle + database |
| `npm run stack -- --bulk --setup-only` | Hanya reset data uji |

## Menjalankan — manual

**1. Oracle** (sekali, membuat container):

```bash
docker run -d --name subsync-oracle-free-lite -p 1521:1521 \
  -e ORACLE_PWD="<ORACLE_PWD dari hacktive-be-core/.env>" -e TZ=Asia/Jakarta \
  -v subsync_oracle_data:/opt/oracle/oradata \
  --health-cmd /opt/oracle/checkDBStatus.sh --health-interval 20s --health-retries 15 \
  --restart unless-stopped \
  container-registry.oracle.com/database/free:23.26.4.0-lite
```

> Git Bash di Windows: awali dengan `MSYS_NO_PATHCONV=1 `, kalau tidak healthcheck selalu `unhealthy`.

Hari berikutnya cukup `docker start subsync-oracle-free-lite`. Tunggu sampai `docker ps` menampilkan `healthy`.

**2. Backend**:

```bash
cd hacktive-be-core
cp .env.example .env              # PowerShell: Copy-Item .env.example .env
npm ci
npm run db:setup                  # db:init (user SUBSYNC) + db:migration + db:seed
npm run db:seed:bulk -- --fresh   # data uji: 50 biller, 50 nasabah, ±1.000 transaksi
npm run dev                       # http://localhost:3000/api/v1
```

Sudah pernah setup lalu menarik kode baru? Jalankan `npm run db:migration` (ada migrasi kolom
maintenance terjadwal), lalu `npm run db:seed:bulk -- --fresh`.

Pastikan `.env` BE berisi `SCHEDULER_ENABLED=true`. Tanpa itu cron "aktif kembali terjadwal" tidak jalan.

**3. Frontend** (terminal baru):

```bash
cd hacktive-fe-web
cp .env.example .env              # VITE_API_BASE_URL=http://localhost:3000/api/v1
npm ci
npm run dev                       # http://localhost:5173
```

## Akun login (password: lihat seed `hacktive-be-core` / tanya tim)

| Username | Peran | Akses |
| --- | --- | --- |
| `budi.ops`, `rina.ops`* | ADMIN_OPS | Semua menu; ubah status biller, retry transaksi |
| `sari.biz` | ADMIN_BIZ | Batch Analytics, Biller (tambah/ubah), Insiden (lihat) |
| `super.admin`* | SUPER_ADMIN | Semua |

\* dibuat oleh `db:seed:bulk`.

## Isi data uji (`db:seed:bulk -- --fresh`)

- 50 biller (46 dari seed bulk + 4 dasar). **Netflix Standard** dibuat bermasalah (timeout 504) agar
  halaman Insiden dan Retry Queue berisi. **Prime Video** maintenance terjadwal (aktif kembali ±20 jam lagi),
  **Biznet Home** maintenance manual.
- 50 nasabah, ±150 mandat, ±1.000 transaksi 6 bulan terakhir termasuk batch hari ini dan ±20 Retry Queue.
- `--fresh` menghapus data uji lama lalu membuat ulang. Data `db:seed` dan biller buatan sendiri aman.

## Koneksi database via DBeaver

1. DBeaver → **Database → New Database Connection** → pilih **Oracle** → Next.
2. Isi tab **Main**:

   | Field | Nilai |
   | --- | --- |
   | Connection type | Basic |
   | Host | `localhost` |
   | Port | `1521` |
   | Database | `FREEPDB1`, pilih **Service Name** (bukan SID) |
   | Authentication | Database Native |
   | Username / Password | `ORACLE_USER` / `ORACLE_PASSWORD` dari `hacktive-be-core/.env` |

3. Klik **Test Connection**. Jika diminta, izinkan DBeaver mengunduh driver Oracle (ojdbc).
4. **Finish**. Tabel ada di schema **SUBSYNC** (`BILLERS`, `MANDATES`, `TRANSACTIONS`, …).

Akses DBA (mis. melihat semua user): username `SYS`, password = `ORACLE_PWD` di `.env` BE, Role
**SYSDBA**, service name tetap `FREEPDB1`.

Nilainya ada di `hacktive-be-core/.env` (contoh di `.env.example`): `ORACLE_USER`, `ORACLE_PASSWORD`, `ORACLE_CONNECT_STRING`, dan `ORACLE_PWD` (password SYS). Jangan pakai kredensial ini di server sungguhan.

Gagal konek? Pastikan container `healthy` (`docker ps`) dan port 1521 tidak dipakai proses lain.

## Skenario uji cepat

| Coba | Login | Langkah |
| --- | --- | --- |
| Filter & ekspor analytics | `sari.biz` | Batch Analytics → pilih 30 Hari / Rentang + kategori → **Ekspor** |
| Maintenance terjadwal | `budi.ops` | Biller & Jadwal → ⋯ → **Ubah ke Maintenance** → pilih alasan → **Terjadwal** (mis. 2 menit lagi). Biller aktif sendiri setelah waktu lewat |
| Insiden | `budi.ops` | Insiden Biller → **Switch to Retry** atau **Hold Batch** |
| Retry | `budi.ops` | Retry Queue → tab alasan → **Retry Now** / centang beberapa baris |
| Tambah biller | `sari.biz` | Biller & Jadwal → **Tambah Biller** |
| Sidebar | semua | Tombol panel di kiri atas menyembunyikan sidebar (tersimpan di browser) |

## Scripts

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Vite dev server (5173) |
| `npm run build` | Typecheck + build ke `dist/` |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm test` | Vitest (komponen, halaman, store, `lib/axios` 401/refresh) + self-check `money`, `pagination`, `csv` |
| `npm run test:watch` | Vitest mode watch |
| `npm run stack` | Full stack lokal (lihat atas) |
| `npm run audit` | Cek `vercel.json`, struktur atomic design, `.env.example` tanpa rahasia, `mvp-manifest.json` |

## Test

- **Unit/komponen**: Vitest + Testing Library (jsdom). Satu file `<Komponen>.test.tsx` di samping source,
  pola Arrange–Act–Assert. Jalankan `npm test`.
- **E2E demo**: hasil Playwright (screenshot, video, ekspor CSV/XLS/PDF, log API) ada di [`docs/demo`](docs/demo).
  Dipakai untuk dokumentasi tampilan, bukan pengganti test unit.

## Docker (linux/amd64 + linux/arm64)

`VITE_API_BASE_URL` adalah **build arg** karena Vite menanamkannya saat build.

```bash
docker compose up --build     # http://localhost:3001

docker buildx create --use --name subsync-builder   # sekali
docker buildx build --platform linux/amd64,linux/arm64 \
  --build-arg VITE_API_BASE_URL=https://api.example.com/api/v1 \
  -t <registry>/subsync-fe-web:latest --push .
```

## Masalah umum

| Gejala | Solusi |
| --- | --- |
| `Docker belum menyala` | Buka Docker Desktop, tunggu "Engine running". |
| `ORA-01017: invalid credential` | User `SUBSYNC` belum ada. Jalankan `npm run db:init` di BE. |
| Error kolom `MAINTENANCE_REASON` / `REACTIVATE_AT` | Migrasi baru belum jalan. `npm run db:migration` di BE. |
| Container Oracle `unhealthy` padahal "DATABASE IS READY" | Path healthcheck rusak oleh Git Bash. `docker rm -f subsync-oracle-free-lite` lalu buat ulang dengan `MSYS_NO_PATHCONV=1` (data aman di volume). |
| Port 1521/3000/5173 terpakai | Matikan proses lama. |
| "Server tidak dapat dihubungi" | BE mati atau `VITE_API_BASE_URL` salah. |
| Biller maintenance terjadwal tidak aktif sendiri | `SCHEDULER_ENABLED=true` di `.env` BE, lalu restart BE. |

Hapus total database (tidak bisa dibatalkan):

```bash
docker rm -f subsync-oracle-free-lite
docker volume rm subsync_oracle_data
```
