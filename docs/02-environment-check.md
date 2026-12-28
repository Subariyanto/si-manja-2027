# SI-MANJA 2027 — Tahap 0: Kesiapan Environment Pengembangan

Diperiksa: 28 Desember 2026 · Host pemeriksaan: `EduSmartDigital` (Linux)

## 1. Hasil Pemeriksaan

| Komponen | Status | Catatan |
|---|---|---|
| Node.js | OK | v24.22.1 |
| npm | OK | 11.19.1, registry `registry.npmjs.org` terjangkau |
| Git | OK | 2.43.0 |
| GitHub CLI | OK | login sebagai `Subariyanto` (dipakai nanti untuk CI) |
| Python | OK | 3.12.3 (untuk node-gyp) |
| Compiler (make/g++) | OK setelah pemasangan | Awalnya tidak ada; dipasang `build-essential` + `python3-dev` |
| Electron | OK | 45.8.2 terunduh, berjalan di `xvfb-run --no-sandbox` (v45.8.2) |
| better-sqlite3 | OK | 13.2.0 prebuilt; diuji di Node 24 (ABI 137) dan Electron 45 (ABI 150) → SQLite 3.54.1 |
| GTK/Chromium libs | OK setelah pemasangan | Awalnya `libgtk-3.so.0` tidak ada; dipasang `libgtk-3-0t64`, `libxss1`, `libsecret-1-0` |
| Xvfb | OK | `/usr/bin/xvfb-run` tersedia untuk uji headless |
| Playwright Chromium | OK | cache `chromium-1228` tersedia |
| Wine | **TIDAK ADA** | Tidak bisa cross-build installer Windows dari host Linux ini |
| Paket macOS | **TIDAK MUNGKIN** | DMG/signing hanya di macOS |
| Disk | Cukup terbatas | `/` 45 GB, sisa **12 GB** (74% terpakai) |
| RAM | Cukup | 11 GB total, ~8 GB tersedia |
| CPU | 4 vCPU | Cukup untuk build |

## 2. Kesimpulan

Host Linux ini **cukup** untuk pengembangan aplikasi Electron dan pengujian fungsional
(memakai Xvfb + `--no-sandbox`), serta untuk paket **Linux** dan `electron-builder --dir`
sebagai uji.

Host ini **tidak dapat** menghasilkan/ memverifikasi installer **Windows (NSIS)** dan **macOS
(DMG/notarization)**. Keduanya harus dibangun di mesin target atau lewat **GitHub Actions**
(`windows-latest`, `macos-latest`). Repo GitHub + akun `gh` sudah tersedia → CI adalah jalur
paling realistis.

## 3. Tindakan Environment yang Sudah Dilakukan (hanya di host dev)

- `apt-get install build-essential python3-dev` — kompilasi modul native.
- `apt-get install libgtk-3-0t64 libxss1 libsecret-1-0` — dependensi runtime Electron.
- Tidak ada perubahan pada proyek lama maupun VPS.
- Lokasi uji sementara: `/tmp/envcheck`, `/tmp/electroncheck` (bukan bagian proyek).

## 4. Kendala yang Ditemukan

1. **Tanpa Wine** → installer Windows tidak bisa dibuat lokal. Opsi: (a) GitHub Actions
   `windows-latest`, (b) build di laptop Windows Yanto, (c) pasang Wine (tidak disarankan).
2. **macOS tidak bisa dibangun dari Linux** → perlu runner macOS atau mesin Mac.
3. **Code signing** belum ada: Windows SmartScreen akan memperingatkan installer tanpa
   sertifikat; macOS Gatekeeper memblokir tanpa Developer ID + notarization.
4. **Electron sandbox di host headless** memerlukan `--no-sandbox` saat uji; di mesin pengguna
   production tetap memakai sandbox normal.
5. **Disk sisa 12 GB** — cukup, tetapi `node_modules` + cache Electron + installer bisa memakan
   1.5–2.5 GB; perlu dibersihkan berkala.
6. **Tidak ada akses langsung ke Windows/macOS** untuk uji UI nyata; QA visual dilakukan via
   Xvfb screenshot + Playwright.

## 5. Prasyarat Mesin Pengguna (target)

- Windows 10 (1809+) / 11 x64, RAM minimal 4 GB, ruang disk 1 GB.
- macOS 12+ (Intel/Apple Silicon), RAM 4 GB.
- Tidak membutuhkan internet untuk operasi harian.
