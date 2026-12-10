# PROMPT INSTRUKSI PENGEMBANGAN FRONTEND WEB: WONDR SUBSYNC

Bertindaklah sebagai **Principal Frontend Engineer & UI/UX Architect**. Tugas kamu adalah membangun aplikasi Frontend Web untuk ekosistem **wondr SubSync** (Smart Recurring & Subscription Hub by BNI) di dalam folder proyek yang sudah tersedia (`hacktive-fe-web`), yang bersebelahan dengan folder backend (`hacktive-be-core`).

---

## 1. KONTEKS ARSITEKTUR & BATASAN DOMAIN (CRITICAL)
1. **Repositori Backend (`../hacktive-be-core`):**
   - Backend menggunakan Node.js + Express + TypeScript + TypeORM + Oracle Database 23ai (`Base URL: /api/v1`).
   - **WAJIB BACA:** Sebelum menulis kode, periksa folder `../hacktive-be-core/.requirements/` (`AUTH.md`, `ACCOUNTS.md`, `BILLERS.md`, `SUBSCRIPTIONS.md`, `NOTIFICATIONS.md`, `TRANSACTIONS.md`, `SCHEDULER.md`, `ANALYTICS.md`) dan `../hacktive-be-core/postman/` untuk memastikan kesesuaian payload, endpoint, HTTP method, dan parameter query.
2. **Pemisahan Fitur Biometrik (Mobile-Only vs Web):**
   - Fitur **Biometric Enrollment & Challenge-Response Signature** (`USER_BIOMETRICS`, RSA-2048/ECDSA-P256) **HANYA UNTUK APLIKASI MOBILE**.
   - **Pada Web Frontend ini, JANGAN mengimplementasikan WebAuthn, hardware biometric prompt, atau pendaftaran kunci biometrik.**
   - Jika ada flow atau tampilan status mandat di Web yang menampilkan `is_biometric_verified` atau `biometric_token`, tampilkan hanya sebagai *read-only badge/informasi* (misalnya: *"Terverifikasi via wondr Mobile"*).
   - Autentikasi pada Web Frontend murni menggunakan **Email/Username + Password** dengan mekanisme JWT (`accessToken` 15 menit + `refreshToken` rotation).
3. **Target Pengguna Web (`actorType`):**
   - **wondr SubSync Operations Portal (Web Admin):** Untuk staf internal BNI (`ADMIN_OPS`, `ADMIN_BIZ`, `SUPER_ADMIN`) — mengelola Katalog Biller (CRUD & Maintenance Circuit Breaker), Monitoring Batch Debit Harian WIB & Retry Queue (`504` timeout), Trigger Manual Scheduler, Inbox Notifikasi Operasional, dan Executive Dashboard Fee-Based Income (FBI) + Export CSV.
   - *(Opsional/Jika tercakup dalam Figma)* **wondr Web Customer View:** Portal nasabah untuk melihat ringkasan langganan aktif, kalender tagihan, riwayat e-receipt, dan pengaturan pengingat `H-X` / *Silent Auto-Debit* (tanpa fitur pendaftaran/otorisasi biometrik baru yang membutuhkan perangkat mobile).

---

## 2. RUJUKAN DESAIN UI/UX & RESPONSIVITAS (FIGMA)
- **Link Desain Figma (Wajib Diikuti):**
  `https://www.figma.com/design/Ia8JThUTFs2Wu2rIbZhyGf/Wondr-Subsyn?node-id=69-137&m=dev&t=CdCJi2duxZMDZ1H9-1`
- **Identitas Visual & Design System:**
  - Ekstrak dan terapkan warna, tipografi (font family, weight, scale), border-radius, elevation/shadow, serta komponen UI agar **100% konsisten dengan tampilan *wondr by BNI*** yang ada pada Figma tersebut.
  - Gunakan palet warna khas **wondr by BNI** (Teal/Tosca gelap & cerah, aksen Oranye/Coral energik, latar belakang bersih/off-white, serta semantic badge colors untuk status `ACTIVE`, `PAUSED`, `MAINTENANCE`, `SUCCESS`, `FAILED`, `RETRY_QUEUE`).
- **Responsivitas Penuh (Mobile-First & Desktop Web):**
  - Antarmuka harus **100% responsif** baik saat dibuka di layar **Desktop/Website** (sidebar navigasi penuh, tabel data multi-kolom, grid analitik) maupun saat diakses melalui **Mobile Browser** (collapsible drawer/bottom navigation, card-based table fallback, touch-friendly controls).

---

## 3. TECH STACK & SETUP INFRASTRUKTUR (`hacktive-fe-web`)
Folder `hacktive-fe-web` saat ini berisi inisialisasi React polosan dengan Zustand, TanStack Query, dan Axios. Lakukan konfigurasi dan instalasi berikut:
1. **Styling:** Install dan konfigurasikan **Tailwind CSS** (beserta plugin `postcss`/`autoprefixer` atau `@tailwindcss/vite` sesuai bundler yang ada di `package.json`), lengkap dengan custom theme tokens (colors, fonts, spacing) di konfigurasi Tailwind agar sesuai dengan Design System Figma.
2. **Icon & Visualisasi Data:** Install `lucide-react` untuk ikonografi yang bersih dan `recharts` (atau library chart ringan yang responsif) untuk grafik analitik Fee-Based Income (FBI) & performa Biller.
3. **State Management & Networking:**
   - **Axios (`src/lib/axios.ts`):** Buat instance terpusat dengan *Request Interceptor* (menyisipkan `Authorization: Bearer <accessToken>`) dan *Response Interceptor* (menangani `401 Unauthorized` secara otomatis dengan antrean *silent refresh token* ke `/api/v1/auth/refresh`, serta memetakan error response backend menjadi objek error terstruktur).
   - **TanStack Query (`src/lib/query-client.ts`):** Gunakan untuk seluruh *server state* (fetching, caching, pagination, optimistic updates, dan invalidasi cache pasca-mutasi).
   - **Zustand (`src/stores/`):** Gunakan **hanya** untuk *client/UI state* (status autentikasi/user session, toggle sidebar/drawer mobile, filter tabel lokal, modal state, dan toast notification queue).

---

## 4. SETUP DOCKER MULTI-ARSITEKTUR (ARM64 & AMD64)
Buat konfigurasi Docker di dalam `hacktive-fe-web` agar aplikasi dapat berjalan mulus baik di mesin **Apple Silicon (ARM64)** maupun **Linux/Windows (AMD64)**:
1. **`hacktive-fe-web/Dockerfile`:**
   - Gunakan *multi-stage build* berbasis `node:20-alpine` (builder stage) dan `nginx:alpine` (production serving stage) yang mendukung `linux/amd64` dan `linux/arm64`.
   - Konfigurasikan variabel lingkungan build-time (`VITE_API_BASE_URL` atau sesuai bundler) agar dapat di-inject saat build/runtime.
2. **`hacktive-fe-web/nginx.conf`:**
   - Konfigurasikan SPA fallback (`try_files $uri $uri/ /index.html;`) agar React Router tidak mengalami error `404` saat halaman di-refresh.
   - Aktifkan Gzip compression dan cache headers untuk aset statis.
3. **`hacktive-fe-web/.dockerignore`:**
   - Abaikan `node_modules`, `dist`, `.git`, `.env*` (kecuali `.env.example`).
4. **`hacktive-fe-web/docker-compose.yml` & `.env.example`:**
   - Sediakan `docker-compose.yml` mandiri untuk menjalankan container frontend (misalnya pada port `5173` atau `3001` yang sudah di-whitelist di `ALLOWED_ORIGINS` backend).
   - Sertakan perintah build multi-platform (`docker buildx build --platform linux/amd64,linux/arm64 ...`) di `README.md`.

---

## 5. STANDAR STRUKTUR FOLDER & KONVENSI PENULISAN (MIRIP DENGAN BACKEND)
Struktur folder dan penamaan di `hacktive-fe-web/src/` harus **selaras dan cerminan langsung** dari struktur modular `hacktive-be-core/src/` agar mudah di-maintain oleh tim yang sama:

```text
hacktive-fe-web/
├── docker/
│   └── nginx/
│       └── default.conf
├── public/
├── src/
│   ├── lib/                        # Cerminan core-be/lib/
│   │   ├── axios.ts                # HTTP client + JWT refresh interceptor
│   │   ├── query-client.ts         # Konfigurasi TanStack Query
│   │   ├── money.ts                # Formatter & kalkulasi aman string desimal IDR (Rp 54.990,00)
│   │   ├── date.ts                 # Formatter tanggal/waktu zona WIB (Asia/Jakarta)
│   │   ├── errors.ts               # Parser standar error envelope backend
│   │   └── constants.ts            # Enum & konstanta global
│   ├── types/                      # Kontrak TypeScript 1:1 dengan skema database & API BE
│   │   ├── api.types.ts            # Standard Success & Error Envelope + Pagination Meta
│   │   ├── database.types.ts       # Definisi interface tabel (User, AdminUser, Account, Biller, dll.)
│   │   └── <feature>.types.ts
│   ├── stores/                     # Zustand stores (UI & Auth session state)
│   │   ├── useAuthStore.ts
│   │   └── useUiStore.ts
│   ├── components/                 # Reusable Atomic & Composite UI Components (Design System)
│   │   ├── ui/                     # Button, Input, Select, Badge, Card, Modal, Drawer, Table, Skeleton, Toast
│   │   └── layout/                 # AppShell, Sidebar, Topbar, MobileNav, PageHeader
│   ├── routes/                     # Konfigurasi React Router, ProtectedRoute & RoleGuard (RBAC)
│   ├── auth/                       # Modular per-fitur (sama persis dengan src/<feature>/ di BE)
│   │   ├── auth.api.ts             # Fungsi pemanggil endpoint Axios
│   │   ├── auth.queries.ts         # Custom hooks TanStack Query (useLogin, useLogout, useMe)
│   │   ├── auth.schema.ts          # Validasi form client-side (Zod)
│   │   └── pages/                  # LoginPage, dll.
│   ├── accounts/
│   ├── billers/                    # Katalog Biller, Form Tambah/Edit Biller, Toggle Circuit Breaker
│   ├── subscriptions/              # Daftar Mandat, Detail Mandat, Kalender Tagihan
│   ├── notifications/              # Inbox Notifikasi Admin/User, Badge Unread, Mark as Read
│   ├── transactions/               # Audit Log Transaksi, E-Receipt Modal, Monitoring Retry Queue
│   ├── scheduler/                  # Monitoring Job Harian (05:00 & 05:15 WIB) & Manual Trigger
│   └── analytics/                  # Dashboard FBI, Grafik Performa Biller, KPI Cards & Export CSV
├── .dockerignore
├── .env.example
├── docker-compose.yml
├── Dockerfile
└── README.md
```

---

## 6. ATURAN PENAMAAN VARIABEL, TIPE DATA & KEAMANAN UANG (STRICT CONTRACT)
1. **Keselarasan Penamaan Variabel dengan Database & API Backend:**
   - Pertahankan penamaan field yang konsisten dengan kontrak JSON backend (camelCase di payload JSON API yang memetakan kolom Oracle seperti `userId`/`user_id`, `adminId`/`admin_id`, `cifNumber`, `billerCode`, `displayName`, `billingNature`: `'FIXED' | 'DYNAMIC'`, `fixedAmount`, `bniFee`, `merchantFee`, `regexValidator`, `endpointUrl`, `status`, `mandateId`, `customerRefNumber`, `billingCycleDay`, `isBiometricVerified`, `lastDetectedAmount`, `daysBefore`, `alertOnPriceHike`, `totalDebited`, `responseCode`, `failureReason`, `retryCount`, `idempotencyKey`, `executedAt`).
   - Pastikan seluruh tipe `enum` / union type di TypeScript (`role`: `'ADMIN_OPS' | 'ADMIN_BIZ' | 'SUPER_ADMIN'`, `biller.status`: `'ACTIVE' | 'MAINTENANCE' | 'INACTIVE'`, `mandate.status`: `'ACTIVE' | 'PAUSED' | 'TERMINATED'`, `transaction.status`: `'PENDING' | 'SUCCESS' | 'FAILED' | 'RETRY_QUEUE'`, `notification.category`: `'SUBSCRIPTION' | 'TRANSACTION' | 'SECURITY' | 'OPERATIONS' | 'SYSTEM' | 'PROMO'`) sama persis dengan `CHECK` constraint Oracle 23ai.
2. **Strict Money Handling (Zero Float Rounding Bugs):**
   - Backend mengirimkan seluruh nilai uang sebagai **string 2 desimal** (contoh: `"54990.00"` dengan `"currency": "IDR"`).
   - **DILARANG** melakukan operasi matematika native JavaScript (`+`, `-`, `*`, `/`, `parseFloat`) secara sembarangan untuk menghitung total tagihan atau pendapatan.
   - Buat utilitas `src/lib/money.ts` (menggunakan `decimal.js` atau `Intl.NumberFormat('id-ID')` berbasis string parsing aman) untuk memformat tampilan mata uang ke format Rupiah standar Indonesia (contoh: `Rp 54.990,00` atau `Rp 54.990`).
3. **Standard API Envelope Handling:**
   - Seluruh response sukses mengikuti struktur:
     ```json
     {
       "success": true,
       "message": "Operation succeeded",
       "data": {},
       "meta": { "page": 1, "limit": 20, "total": 40, "totalPages": 2 }
     }
     ```
   - Seluruh response error mengikuti struktur:
     ```json
     {
       "success": false,
       "error": {
         "code": "INSUFFICIENT_BALANCE",
         "message": "Account balance is insufficient for this debit",
         "details": [],
         "requestId": "req-12345"
       }
     }
     ```

---

## 7. PRINSIP REKAYASA PERANGKAT LUNAK & KUALITAS KODE
- **SOLID Principles:**
  - *Single Responsibility:* Pisahkan secara tegas antara layer pemanggilan HTTP (`*.api.ts`), state server & caching (`*.queries.ts`), komponen presentasional murni (`components/ui/`), dan komponen container/halaman (`pages/`).
  - *Open/Closed & Interface Segregation:* Buat komponen tabel, filter, modal, dan form field berbasis props generik yang dapat diperluas tanpa memodifikasi kode inti komponen.
- **DRY (Don't Repeat Yourself):**
  - Gunakan satu komponen `DataTable` reusable dengan dukungan pagination (`meta`), sorting, search debounce, loading skeleton, dan empty state.
  - Gunakan satu mekanisme terpusat untuk menampilkan notifikasi error/sukses (Toast) yang otomatis membaca `error.message` dan `error.requestId` dari backend.
- **Error Handling & UX States Profesional:**
  - Setiap halaman dan widget wajib menangani 4 kondisi secara eksplisit: **Loading State** (Skeleton loader sesuai layout), **Empty State** (ilustrasi/pesan informatif + CTA), **Error State** (pesan ramah pengguna + kode referensi `requestId` + tombol *Coba Lagi*), dan **Success State**.
  - Validasi form di sisi klien menggunakan `Zod` sebelum request dikirim ke backend, termasuk pengujian live `regexValidator` milik Biller saat admin menginput/menguji pola nomor pelanggan.
  - Terapkan **RBAC (Role-Based Access Control)** pada navigasi dan tombol aksi sesuai peran admin (`ADMIN_OPS`, `ADMIN_BIZ`, `SUPER_ADMIN`).

---

## 8. URUTAN EKSEKUSI KERJA
1. Inspeksi isi `hacktive-fe-web/package.json` dan file spesifikasi di `../hacktive-be-core/.requirements/`.
2. Setup **Tailwind CSS**, konfigurasi design tokens **wondr by BNI** sesuai Figma, serta buat file konfigurasi **Docker (ARM64/AMD64)** (`Dockerfile`, `nginx.conf`, `docker-compose.yml`, `.dockerignore`, `.env.example`).
3. Bangun fondasi arsitektur di `src/lib/`, `src/types/`, `src/stores/`, `src/components/ui/`, dan `src/components/layout/`.
4. Implementasikan seluruh modul fitur (`auth`, `analytics`, `billers`, `subscriptions`, `transactions`, `scheduler`, `notifications`, `accounts`) secara lengkap, bersih, responsif (mobile & desktop), dan tanpa dependensi fitur biometrik.
5. Jalankan `npm run build` dan `npm run typecheck` untuk memastikan **0 TypeScript errors** dan siap dijalankan baik via `npm run dev` maupun `docker compose up --build`.