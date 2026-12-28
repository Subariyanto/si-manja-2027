# Laporan Tahap 1 — Fondasi SI-MANJA 2027

## Keputusan pemilik
Electron + TypeScript + React + Vite + Tailwind + better-sqlite3 disetujui. Instrumen lama 41 indikator **tidak digunakan**. Master paket baru 8 komponen/24 indikator SM01–SM24, skor 0–3/BT/BB/TR, masih draf. Tidak ada impor aplikasi lama. Enkripsi DB aktif diputuskan sebelum produksi. Backup pengguna wajib terenkripsi. Windows dan macOS target akhir.

## Implementasi
- Main process Node, preload contextBridge, renderer React/TypeScript dengan tema zamrud/putih/emas dan delapan navigasi. Belum ada CRUD supervisi.
- `schema.sql` paket dipertahankan persis sebagai referensi/migrasi awal. Tambahan tabel teknis `app_settings` dan `schema_migrations` dibuat terpisah saat inisialisasi. Master asli disimpan beserta hash SHA-256.
- Database fisik otomatis per hash SHA-256 ID akun simulasi, bukan nama tampilan. Akun tetap di main, tidak bisa diganti oleh renderer. Ini **bukan autentikasi produksi**.
- Folder otomatis Data, Bukti, Backup, Laporan, Log. Tidak ada localStorage/IndexedDB. Data UI sementara hanya React state.
- Inisialisasi memakai file staging `.initializing` baru, transaksi seed, checkpoint, rename. Staging tertinggal menghentikan pembukaan untuk pemulihan, bukan ditimpa. File rusak/akun tidak cocok/versi tidak didukung menyebabkan startup gagal tanpa DB pengganti.
- Foreign keys ON, WAL, synchronous FULL, busy_timeout 5000; single instance lock dan transaksi SQL.
- Migrasi v1/hash dicatat. Belum ada upgrade skema v2; upgrade masa depan memerlukan staging + backup terenkripsi + rollback, bukan menjalankan schema.sql pada DB lama.
- IPC hanya `app:info` dan `simulation:saveProfile`, validasi sender/main frame, zod strict dan query parameterized.
- contextIsolation/sandbox/webSecurity ON, nodeIntegration OFF; CSP lokal, permission ditolak, popup/navigasi remote diblokir. Tidak ada klien VPS, telemetri, auto-update atau upload supervisi. Tidak ada operasi jaringan dari main.
- Backup/export/restore pengguna **belum tersedia**, sehingga tidak menghasilkan backup plaintext. Folder Backup hanya disediakan. Database aktif belum terenkripsi; hanya data simulasi diizinkan.

## Lokasi standar
- Windows: `%LOCALAPPDATA%/SI-MANJA/Profiles/<SHA256-account-id>/Data/simanja.db`.
- macOS: `~/Library/Application Support/SI-MANJA/Profiles/<SHA256-account-id>/Data/simanja.db`.
- Linux pengembangan: `~/.config/SI-MANJA/Profiles/<SHA256-account-id>/Data/simanja.db`.
- Akun simulasi awal `SIMULATION-PENGAWAS-2027`; variabel override hanya untuk harness integrasi unpackaged dengan `SIMANJA_TEST_MODE=1`.

## Struktur aktual
```
si-manja-2027/
  package.json, package-lock.json, tsconfig.json, electron.vite.config.ts
  resources/reference/             seluruh paket asli
  src/main/index.ts               lifecycle, jendela, network guard, IPC
  src/main/db/profile.ts          akun, validasi master, SQLite, inisialisasi
  src/main/db/migrations/001-reference.sql
  src/preload/index.ts            dua API sempit
  src/renderer/index.html         CSP
  src/renderer/src/{App.tsx,main.tsx,styles.css,assets.d.ts}
  tests/integration/electron.cjs
  artifacts/                      screenshot dan hasil uji
  docs/                           analisis, audit paket, laporan ini
```

## Hasil verifikasi
- TypeScript `tsc --noEmit`: lulus.
- `electron-vite build`: main/preload/renderer lulus.
- Python referensi **32/32**: SQLite 3.45.1, `artifacts/reference-results.txt`. Ini membuktikan harness referensi, bukan seluruh fitur bisnis sudah tersedia di Electron.
- Electron integration **15/15**, driver SQLite 3.54.1: `artifacts/integration-results.txt` dan `.json`. Mencakup startup/folder/DB, master, keamanan preload, 8 navigasi, save UI, invalid IPC, CSP blok fetch eksternal, restart + clear cache, screenshot/lokasi, 2 akun, integritas/WAL/FK, rollback, hash migrasi, mismatch akun, DB rusak tidak ditimpa.
- Runtime npm audit: 0 kerentanan terlapor pada waktu pemeriksaan, bukan jaminan bebas risiko.
- Screenshot `artifacts/tahap1-beranda.png` dan `tahap1-pengaturan.png`.

## Cara menjalankan
```
npm ci
npm run dev
# uji di Linux headless:
xvfb-run -a npm test
```
`dev` melakukan build lalu membuka bundle lokal, bukan memuat renderer dari server remote/HMR. Untuk host Linux yang belum mendukung sandbox Chromium, harness test saja menggunakan `--no-sandbox`; aplikasi produksi tidak mematikan sandbox. Tidak mengubah sysctl/permission chrome-sandbox.

## Batas dan kendala
- Hanya Linux headless diuji. Windows/macOS installer, keychain, izin ACL, arsitektur ARM/Intel, signing/notarization belum diuji. Wine tidak terpasang; bukan bukti bahwa semua metode cross-build Windows mustahil.
- Windows ACL privat perlu diverifikasi native sebelum data nyata. Mode POSIX folder 0700/file 0600 tidak mewakili ACL Windows.
- Belum diuji disk penuh, permission denial, crash/power loss, backup passphrase/tamper/restore, upgrade v2, lisensi atau sesi offline. Perlindungan belum layak produksi.
- DB aktif belum terenkripsi, backup belum diimplementasikan; jangan masukkan data madrasah nyata.
- Paket npm transitive build memiliki beberapa deprecation warning; audit dev/signing packaging perlu dikerjakan sebelum produksi.
- Aplikasi lama tidak diubah. Tidak membuat repo remote, tidak deployment, tidak mengakses VPS.
- Tahap 2 belum dikerjakan. Menunggu persetujuan pemilik.

## Database pengembangan yang sudah terbentuk
`/home/edusmart/.config/SI-MANJA/Profiles/6a36f40e9ed89aea26cd7ba6a36be10ef1a3b7d01557ea3650b0eb47156cb924/Data/simanja.db`

Profil: Pengawas Simulasi. File dibuka melalui Electron normal (bukan override test root), master 24 indikator dan SQLite 3.54.1.
