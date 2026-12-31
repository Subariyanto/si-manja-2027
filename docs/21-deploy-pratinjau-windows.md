# Deploy pratinjau — SI-MANJA 2027 (Windows)

Deploy ini dibuat atas permintaan Yanto (31 Desember 2026) untuk bisa mencoba hasil
Tahap 7 sebelum penyempurnaan lanjutan. Sifatnya **pratinjau SIMULASI**, bukan rilis
produksi dan bukan Tahap 8/10.

## Jalur deploy
SI-MANJA 2027 adalah aplikasi desktop Electron local-first (SQLite per profil akun),
sehingga deploy berarti menerbitkan aplikasi yang dapat diunduh, bukan menaruh data di VPS.

- Repositori: <https://github.com/Subariyanto/si-manja-2027> (publik, riwayat lengkap Tahap 1–7 + tag).
- Build installer: GitHub Actions `.github/workflows/build-windows.yml` pada runner `windows-latest`.
- Rilis: halaman **Releases** repositori, tag `v0.1.0-preview`, ditandai prerelease.
- Aset: `SI-MANJA 2027 Setup 0.1.0.exe` (NSIS x64) dan `SI-MANJA 2027-0.1.0-win.zip` (portabel).

Build dari Linux lokal tidak dapat menghasilkan installer Windows karena
`better-sqlite3` 13.2.0 tidak menyediakan prebuild Electron 45.8.2 win32-x64 dan
`node-gyp` tidak mendukung kompilasi silang; karena itu build dilakukan di runner Windows asli.

## Cara mencoba
1. Unduh installer dari halaman Releases (atau artefak workflow Actions).
2. Jalankan installer. Karena belum ditandatangani, SmartScreen bisa meminta "Run anyway".
3. Aplikasi terbuka dengan profil `SIMULATION-PENGAWAS-2027`; data tersimpan di
   `%LOCALAPPDATA%\SI-MANJA\Profiles\<hash akun>\Data\simanja.db` (folder `Laporan/`, `Bukti/`, `Backup/`).
4. Modul yang tersedia: Madrasah Binaan, Pemetaan Mutu, Program & RPM, Supervisi Manajerial,
   Tindak Lanjut/RTL, dan Laporan (5 jenis: hasil supervisi, rekapitulasi, program, RTL, RHK).
5. Hapus data: tutup aplikasi lalu hapus folder `%LOCALAPPDATA%\SI-MANJA`.

## Yang belum ada (tetap like Tahap 7)
- Tanda tangan kode (code signing) dan notarization; macOS belum dibangun/diuji.
- Pengujian native Windows/macOS yang diformalkan, pencetakan native, dan sertifikasi tampilan Office.
- Aktivasi/lisensi VPS, backup terenkripsi/restore, enkripsi database.
- Tag `stage7-verified` (lokal) tetap menunjuk commit verifikasi Tahap 7 yang sama; commit deploy ini hanya menambah workflow dan dokumentasi.

## Verifikasi deploy
- Workflow: `gh run list --repo Subariyanto/si-manja-2027` dan `gh run view <id> --log`.
- Rilis: `gh release view v0.1.0-preview --repo Subariyanto/si-manja-2027`.

## Situs pratinjau live (31 Desember 2026)
- URL: <https://subariyanto.github.io/si-manja-2027/> (GitHub Pages, build_type workflow).
- Isi: ringkasan rilis, tautan unduhan installer/zip, lima contoh laporan PDF/XLSX, lima screenshot modul Laporan.
- Sumber statis di `site/`; deploy lewat `.github/workflows/pages.yml` (Actions run 52889612045 sukses, commit `b3f1b72`).
- Verifikasi: halaman 200 text/html, sample PDF 200 application/pdf, screenshot 200 image/png.
