# SI-MANJA 2027
Sistem Informasi Supervisi Manajerial Madrasah.

**Subariyanto, S.Pd., M.Pd.I. — Pokjawas Madrasah Kabupaten Jember**

## Status
Tahap 1 fondasi desktop local-first. **Simulasi saja, bukan produksi.** Target Windows/macOS; pemeriksaan saat ini Linux headless. Delapan menu berupa navigasi dasar, belum CRUD supervisi.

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

Detail hasil, lokasi DB, batas keamanan dan pekerjaan tertunda: [docs/08-tahap1-hasil.md](docs/08-tahap1-hasil.md).

Dokumen Tahap 0 (01–06) adalah rancangan awal historis. Keputusan pemilik/paket referensi dan laporan Tahap 1 mengatasi perbedaan (24 indikator, skor 0–3, database per akun, backup terenkripsi wajib).
