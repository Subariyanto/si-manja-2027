# SI-MANJA 2027
Sistem Informasi Supervisi Manajerial Madrasah.

**Subariyanto, S.Pd., M.Pd.I. — Pokjawas Madrasah Kabupaten Jember**

## Status
Tahap 4 — Program Pengawasan dan RPM (empat tab, sasaran, jadwal, ringkasan, PDF/XLSX rencana), dilengkapi Pemetaan Mutu Tahap 3 dan Madrasah Binaan Tahap 2. **Simulasi saja, bukan produksi.** Target Windows/macOS; pemeriksaan saat ini Linux headless. Menu Madrasah Binaan, Pemetaan Mutu dan master read-only di Pengaturan aktif; modul Program Pengawasan aktif; Tahap 5 dan seterusnya belum dikerjakan.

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

Verifikasi: `xvfb-run -a npm test`; bukti sembilan gate Tahap 4 di `artifacts/verification-stage4/final/commands.json` ditambah uji ulang review. Laporan: [Tahap 4](docs/14-tahap4-hasil.md). Checkpoint lokal: `stage4-verified`; sebelumnya `stage3-verified`. PDF/XLSX hasil ekspor tidak terenkripsi. Uji tambahan: `xvfb-run -a node tests/integration/planning.cjs` dan `xvfb-run -a node tests/integration/planning-safety.cjs`.
