# SI-MANJA 2027 — Tahap 0: Rekomendasi Teknologi

Tanggal: 28 Desember 2026 · Status: usulan untuk persetujuan

## 1. Ringkasan Pilihan

| Lapisan | Pilihan utama | Alasan |
|---|---|---|
| Runtime desktop | **Electron 45** (Node 24 tertanam) | Stabil, dukungan Windows/macOS matang, tooling electron-vite & electron-builder |
| Bahasa | **TypeScript** | Kontrak IPC & skema data aman; lebih tahan error untuk proyek jangka panjang |
| Frontend | **React 19 + Vite 8** | Komponen UI kaya, ekosistem luas, sudah dikuasai dari proyek sebelumnya |
| Styling | **Tailwind CSS 4** | Cepat, konsisten; tema zamrud–putih–emas lewat token CSS |
| Komponen/ikon | **lucide-react** | Ringan, konsisten |
| Grafik | **recharts** | Chart ringan untuk dashboard & pemetaan mutu |
| Router | **React Router 7** (HashRouter / memory router) | Aman untuk Electron `file://` |
| Database | **SQLite 3.54** via **better-sqlite3 13** | Native sinkron, semua prebuilt tersedia (win32, darwin, linux), performa lokal terbaik |
| Akses data | **Repository + transaksi SQL** (opsional Drizzle nanti) | Skema eksplisit, migrasi SQL berversi berversi sendiri |
| Validasi | **zod 4** | Validasi input di main process sebelum tulis DB |
| PDF | **jsPDF + jspdf-autotable** | Laporan A4 langsung dari aplikasi tanpa server |
| Excel | **exceljs** | Rekap & ekspor |
| QR | **qrcode** | Verifikasi laporan lokal |
| Tanggal | **dayjs** | Ringan, locale Indonesia |
| Ikon aplikasi | `resources/icons` (ikon 512/256/64/32/16) | diproses electron-builder |
| Build/paket | **electron-builder 26** | NSIS (Windows), DMG/zip (macOS), AppImage (Linux uji) |
| Rebuild native | **@electron/rebuild 4** | Menyelaraskan better-sqlite3 dengan ABI Electron |
| Uji unit | **Vitest 5** | Uji domain/service/SQL |
| Uji E2E | **Playwright 1.66** (Electron) | Uji alur UI dengan Xvfb di host dev |
| CI/CD | **GitHub Actions** (windows-latest, macos-latest, ubuntu-latest) | Satu-satunya jalur realistis untuk paket Windows & macOS |

## 2. Arsitektur Proses (Electron)

- **Main process** (Node): pemilik tunggal database SQLite, logika bisnis, validasi zod, laporan.
- **Preload**: `contextBridge` dengan API bernama sempit (`window.simanja.*`), `contextIsolation: true`,
  `sandbox: true`, `nodeIntegration: false`.
- **Renderer** (React): hanya UI + state; tidak pernah menyentuh SQLite/FS langsung.
- **IPC**: channel tetap (allowlist), request/response lewat `ipcRenderer.invoke` → handler
  `ipcMain.handle` yang memvalidasi payload dengan zod.

## 3. VPS (di luar tahap ini)

- Hanya layanan: **auth akun, manajemen akun, aktivasi, lisensi**.
- Disarankan namespace/API baru (mis. `/v1/simanja/...`) di layanan yang sama atau terpisah;
  diputuskan di tahap rencana backend.
- **Tidak ada** endpoint yang menerima data supervisi/madrasah/penilaian.
- Token lisensi disimpan aman di OS keychain (safeStorage Electron), bukan di file teks.
- Offline tolerance: aplikasi tetap berjalan tanpa sinyal; status lisensi dicek berkala saat online.

## 4. Warna & Tema

Token desain (CSS variables → Tailwind):

- Zamrud utama `#047857` (emerald-700), sekunder `#065F46`, aksen muda `#D1FAE5`
- Putih `#FFFFFF`, latar `#F8FAF9`
- Emas `#D4A017` / kuning keemasan `#F59E0B` untuk aksen, badge, garis
- Teks `#0F172A`, muted `#64748B`
- Radius 12 px, bayangan lembut, font sistem (Segoe UI / SF Pro) tanpa font daring

## 5. Alternatif yang Dipertimbangkan

- **Tauri + SQLite**: lebih ringan, tetapi butuh Rust toolchain dan lebih rumit di sini. Tidak dipilih.
- **Electron + sql.js/WASM**: tanpa native module, tetapi rawan kehilangan data & tidak ACID ke file.
  Ditolak karena syarat SQLite fisik.
- **localStorage/IndexedDB**: ditolak tegas sesuai ketentuan.
- **JavaScript murni**: bisa, tetapi TypeScript memberi keamanan kontrak IPC antar proses.

## 6. Keputusan yang Menunggu Persetujuan Yanto

1. TypeScript (rekomendasi) vs JavaScript.
2. Electron 45 + Node 24 vs versi LTS lain.
3. Enkripsi DB (SQLCipher) sekarang atau nanti (fase 2).
4. Apakah modul laporan di renderer (jsPDF) atau main process.
