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

Aturan kode dan ringkasan PRD untuk kontributor/AI ada di [`CLAUDE.md`](CLAUDE.md). Sequence diagram alur FE
(7 tab) ada di [`docs/demo/sequence-diagram.drawio`](docs/demo/sequence-diagram.drawio); buka di app.diagrams.net atau ekstensi Draw.io VS Code.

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
| `npm run audit` | Cek kesiapan demo ALP 4 dimensi (`scripts/mvp-audit.mjs`) |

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

## Kesiapan ALP (Rubrik Final Showcase)

`npm run audit` menjalankan cek 4 dimensi (SPA rewrite `vercel.json`, atomic design, `.env.example` tanpa
rahasia, `mvp-manifest.json`). Penilaian mandiri 15 aspek rubrik (fokus FE web; **Nilai = Bobot × Skor / 4**):

| No | Aspek | Bobot | Skor | Bukti di repo / yang masih perlu |
| --- | --- | --- | --- | --- |
| 1.1 | Validasi pengguna | 6 | 1 | Hanya ringkasan PRD di `CLAUDE.md`. **P0**: persona, keluhan, user journey di slide |
| 1.2 | Cakupan MVP | 4 | 1 | Ruang lingkup 4 menu. **P0**: backlog, DoD, PIC, risiko + mitigasi |
| 2.1 | Arsitektur | 7 | 3 | `LoginPage` → `auth.queries` → `lib/axios.ts` (Bearer) → BE `auth.route` → Oracle → `useAuthStore` |
| 2.2 | Integritas Oracle | 7 | 2 | Enum FE = `CHECK` Oracle, uang via `lib/money.ts`. **P1**: demo SELECT + data invalid di DBeaver |
| 2.3 | CRUD + dok API | 8 | 3 | Biller GET/POST/PATCH/DELETE (soft delete) di `billers.api.ts`; Postman di repo BE |
| 2.4 | JWT, peran, validasi | 8 | 4 | 401 → satu refresh bersama (`lib/axios.ts`), 403 `RoleGuard` + `PERMISSIONS`, 400 Zod + `describeError`; token hanya di memori |
| 3.1 | React Web | 8 | 3 | Reload refetch dari API, `ErrorState` + `requestId`. **P1**: legend `NaN%` saat total 0, polling Insiden gagal = halaman error |
| 3.2 | React Native | 8 | – | Repo mobile |
| 4.1 | Konsistensi data | 10 | 2 | Satu `VITE_API_BASE_URL`, tanpa mock di `src/`. **P1**: demo web ↔ mobile |
| 4.2 | Uji + perbaikan bug | 8 | 3 | 266 test Vitest, E2E `docs/demo`, commit `fix(billers)` dari temuan test. **P2**: tabel matriks uji |
| 4.3 | Deployment | 6 | 3 | Docker multi-stage + nginx + healthcheck, `.env` di-ignore. **P1**: URL demo publik |
| 5.1 | Kode & repo | 6 | 3 | Atomic design + folder per fitur, Conventional Commits |
| 5.2 | Verifikasi kode AI | 4 | 3 | Usulan AI lolos typecheck/lint/test dulu; contoh ditolak: `pool: vmThreads` (test gagal) |
| 5.3 | Pitch & demo | 6 | – | Saat presentasi |
| 5.4 | Tanya jawab | 4 | – | Saat presentasi |

Total **54,25 / 82** poin yang bisa dinilai dari repo ini (±67,75/100 jika 3.2, 5.3, 5.4 dapat skor 3).

**Demo (±7 menit):** masalah & manfaat → arsitektur → login `sari.biz`, tambah biller, reload → login
`budi.ops`, maintenance terjadwal, Retry Now → skenario gagal (password salah, regex salah, menu terlarang)
→ data sama di web, mobile, DBeaver → `npm test` + `docker compose up`.

**Pertanyaan juri yang perlu siap dijawab:**

| Pertanyaan | Jawaban dari kode |
| --- | --- |
| Kenapa uang berupa string? | Hindari error floating point; `lib/money.ts` desimal tepat 2 angka |
| Biller dihapus, riwayatnya? | Soft delete ke `INACTIVE`, transaksi tetap ada |
| Token disimpan di mana? | `accessToken` di memori, refresh token di cookie httpOnly |
| Token habis saat 5 request jalan? | Satu refresh bersama, semua request diulang; refresh ditolak 401/403 → `/login?expired=1` (429/5xx tidak logout) |
| Buka URL di luar peran? | `RoleGuard` di FE + 403 dari BE |
| Error CORS? | Port FE harus ada di `ALLOWED_ORIGINS` BE; cookie butuh `withCredentials` |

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
