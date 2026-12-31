# Tahap 6 — gerbang prasyarat

## Ruang lingkup
Hanya SIMULASI lokal. Tidak ada push/deploy, data nyata, pekerjaan Tahap 7, atau klaim siap produksi.

## Arsip sebelum gerbang
Izin pengguna diterima untuk memindahkan artefak untracked ke luar repositori. Seluruh pohon diperiksa, termasuk berkas ignored yang tidak ditampilkan pada ringkasan status Git. Ditemukan **39 berkas fisik**, bukan hanya 27 entri ringkasan Git. Tidak ada berkas tracked, symlink, kode sumber atau header database SQLite. Ekstensi hanya JSON/log/PNG/PDF/XLSX; JSON dan signature media diperiksa. Folder dipindahkan ke `../si-manja-stage6-archives/61eb7940-338e-4d05-9674-af8c0f307f06/verification-stage6` tanpa overwrite/penghapusan. Manifest ukuran dan SHA-256 sebelum/sesudah identik. Bukti salinan manifest dan verifikasi ada di `artifacts/verification-stage6/`. Tidak memakai git clean/reset. Setelah pemindahan, working tree benar-benar bersih; HEAD/tag stage5-verified sama-sama `5276333a73379e100205923a03e173b011cd37cf`.

## Penyebab Exec failed terdahulu
- `artifacts/verification-stage5/final/gate-10.log`: restart workflow gagal `electron.launch: Target page, context or browser has been closed`, Electron sendiri keluar code 0. `src/main/index.ts` mempertahankan `requestSingleInstanceLock()`. Root DB berbeda tidak memisahkan userData/lock Electron. Dokumentasi Tahap 5 mencatat runner UI bersamaan; gerbang ini menjalankan semua runner satu per satu tanpa mematikan perlindungan.
- `final/latest-5.log`: locator exact Cakupan timeout; runner sekarang memakai label regex.
- `final/ui-expanded.log`: fixture FULL masih memilih 24 indikator; runner sekarang uncheck sebelum SELECTED dan tetap mengassert satu indikator. Assertion aplikasi tidak dilonggarkan.
Percobaan gagal lama dipertahankan, bukan dianggap lulus.

## Pengujian baru
`artifacts/verification-stage6/gate-stage5/commands.json`: 12 perintah gerbang plus npm audit runtime, semuanya exit 0. Log per perintah disimpan. Berurutan: typecheck; build; reference 32/32; integrasi 15/15; madrasah 15/15; pemetaan 17/17; histori 18/18; perencanaan 12; perencanaan-safety 10/10; supervisi 8; supervisi-safety 22/22; UI 11. Runner mencakup integrity_check/foreign_key_check, persistensi, akun terpisah dan restart. Semua artefak historis tracked yang dihasilkan ulang disalin ke subfolder regression lalu byte aslinya dipertahankan.

`integrity.json`: hash 172 berkas legacy identik, master/schema referensi identik checkpoint; hash master `a83cebc5e34a8a6737900618554e9009823293c9d365d3d662176a0530d55b13`. Tidak ada localStorage/sessionStorage/indexedDB pada source atau bundle renderer. `runtime-audit.json` menyimpan hasil audit aktual (exit 0), bukan jaminan bebas kerentanan di masa depan. `passed.json` mencatat waktu pemeriksaan UTC.

Gerbang lulus; implementasi Tahap 6 diizinkan. Ini belum menyatakan implementasi atau tes Tahap 6 selesai. QA native Windows/macOS belum dilakukan.
