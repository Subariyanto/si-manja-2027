# SI-MANJA 2027
Sistem Informasi Supervisi Manajerial Madrasah.

**Subariyanto, S.Pd., M.Pd.I. — Pokjawas Madrasah Kabupaten Jember**

## Status
Tahap 5 — Pelaksanaan Supervisi Manajerial, dengan kunjungan aktual, 24 respons, autosave/konfirmasi, lampiran lokal, aktual 3P, temuan dan snapshot final **SIMULASI**. Modul Tahap 1–4 tetap tersedia. **Bukan produksi**; target Windows/macOS, verifikasi saat ini Linux headless. Tahap 6 belum dikerjakan.

Electron 45.8.2 · TypeScript · React 19.3.1 · Vite 8.4.6 · Tailwind 4.3.5 · better-sqlite3 13.2.0 · zod 4.6.7. Versi tepat dikunci di package-lock.json.

Database SQLite fisik otomatis per akun; tidak ada localStorage/IndexedDB atau upload data supervisi. Tidak ada autentikasi VPS maupun backup pengguna pada tahap ini. Master 8 komponen/24 indikator berasal dari paket pengguna dan tetap **DRAF**.

## Jalankan
```
npm ci
npm run dev
```
## Verifikasi Linux headless
```
xvfb-run -a npm test
```
Harness saja memakai `--no-sandbox` di host pengujian Linux. Production tetap mengaktifkan sandbox.

Detail hasil, lokasi DB, batas keamanan dan pekerjaan tertunda: [docs/12-tahap3-hasil.md](docs/12-tahap3-hasil.md).

Dokumen Tahap 0 (01–06) adalah rancangan awal historis. Keputusan pemilik/paket referensi dan laporan Tahap 1 mengatasi perbedaan (24 indikator, skor 0–3, database per akun, backup terenkripsi wajib).

Verifikasi: `xvfb-run -a npm test`; bukti sembilan gate Tahap 4 di `artifacts/verification-stage4/final/commands.json` ditambah uji ulang review. Laporan: [Tahap 4](docs/14-tahap4-hasil.md). Checkpoint historis: `stage4-verified`; sebelumnya `stage3-verified`. PDF/XLSX hasil ekspor tidak terenkripsi. Uji tambahan: `xvfb-run -a node tests/integration/planning.cjs` dan `xvfb-run -a node tests/integration/planning-safety.cjs`.


Laporan Tahap 5: [docs/16-tahap5-hasil.md](docs/16-tahap5-hasil.md). Gate awal [docs/15-tahap5-gerbang.md](docs/15-tahap5-gerbang.md). Uji tambahan setelah build: `xvfb-run -a node tests/integration/supervision.cjs`, `supervision-safety.cjs`, dan `supervision-ui.cjs` (prefix folder yang sama). Jalankan runner Electron berurutan, bukan bersamaan karena single-instance lock. Database dan bukti belum terenkripsi; jangan gunakan data produksi/sensitif.

Checkpoint Tahap 5 ditandai lokal sebagai `stage5-verified` hanya sesudah seluruh gerbang akhir lulus. Tidak ada push/deploy. Bukti akhir: `artifacts/verification-stage5/final/verified.json`.
