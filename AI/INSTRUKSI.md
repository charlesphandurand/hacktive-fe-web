# Instruksi untuk AI / Kontributor — hacktive-fe-web

Baca file ini sebelum mengubah kode FE.

## Sumber kebenaran

1. **Kontrak API ada di kode BE**, bukan di dokumen:
   - Route: `../hacktive-be-core/src/<feature>/<feature>.route.ts` (method, path, role)
   - Payload & DTO: `../hacktive-be-core/src/<feature>/<feature>.model.ts` (skema Zod dan interface `*DTO`)
   - Envelope: `../hacktive-be-core/lib/response.ts`
   - Spesifikasi naratif: `../hacktive-be-core/.requirements/*.md`; koleksi Postman: `../hacktive-be-core/postman/`
2. **Desain**: Figma *Wondr-Subsyn*, section `Web-admin` (node `69:137`). Token desain ada di `src/index.css`.

## Aturan wajib

- **Uang** selalu berupa string 2 desimal. Gunakan `src/lib/money.ts`. Jangan memakai `parseFloat` atau `+ - * /` pada nilai uang.
- **Tanggal** ditampilkan dalam zona WIB lewat `src/lib/date.ts`.
- **Biometrik** hanya ada di mobile. Jangan memanggil `/auth/biometrics/*` atau `POST /subscriptions`, dan jangan memakai WebAuthn.
- **Server state** dikelola TanStack Query (`<feature>.queries.ts`). Zustand hanya untuk sesi dan UI.
- **Lapisan kode**: `*.api.ts` untuk HTTP, `*.queries.ts` untuk cache dan mutasi, `pages/` sebagai container, `components/ui` untuk tampilan murni.
- **RBAC**: jika BE mengubah `requireAdminRole(...)`, perbarui `PERMISSIONS` di `src/lib/constants.ts`.
- **Enum** harus sama persis dengan CHECK constraint Oracle (`src/types/database.types.ts`).
- **4 state per widget**: loading (Skeleton), empty (EmptyState), error (ErrorState + requestId + Coba Lagi), dan success. Gunakan `QueryState` atau `DataTable`.

## Menambah endpoint baru

1. Tambahkan tipe DTO di `src/types/feature.types.ts`.
2. Tambahkan fungsi di `src/<feature>/<feature>.api.ts`. Gunakan `getData`, `getPage`, atau `sendData` dari `lib/axios.ts`.
3. Tambahkan hook di `<feature>.queries.ts` dan invalidasi key terkait setelah mutasi.
4. Jika halaman baru: daftarkan route di `src/routes/index.tsx` (bungkus dengan `guarded(permission, …)`), lalu tambahkan menu di `src/components/layout/nav.ts`.

## Verifikasi sebelum selesai

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Menjalankan full stack lokal

Jalankan langkah berikut secara berurutan.

1. Nyalakan Docker Desktop.
2. Jalankan database Oracle:
   ```bash
   cd ../hacktive-be-core
   docker compose up -d oracle-db
   ```
   Tunggu sampai status container `healthy`. Proses ini bisa memakan beberapa menit pada run pertama.
   Image `-lite` tidak menjalankan init script otomatis. Jalankan `01_schema.sql` secara manual (lihat `RANGKUMAN.md`).
3. Siapkan database:
   ```bash
   cp .env.example .env
   npm ci
   npm run migration:run
   npm run db:seed
   ```
4. Jalankan BE: `npm run dev` (port 3000).
5. Di terminal lain, jalankan FE: `cd ../hacktive-fe-web && npm run dev` (port 5173).
