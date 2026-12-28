# SI-MANJA 2027 — Tahap 0: Analisis Kebutuhan Teknis

Tanggal: 28 Desember 2026
Pengembang: Subariyanto, S.Pd., M.Pd.I. — Pokjawas Madrasah Kabupaten Jember
Status: **Draf untuk persetujuan** (belum ada kode fitur)

## 1. Ringkasan Produk

Aplikasi desktop **local-first** untuk Pengawas Madrasah melaksanakan supervisi manajerial pada
RA, MI, MTs, MA, dan MAK. Seluruh data supervisi tersimpan di SQLite pada komputer pengguna.
VPS hanya melayani autentikasi akun, aktivasi, dan lisensi.

## 2. Aktor dan Peran

| Aktor | Kebutuhan utama |
|---|---|
| Pengawas Madrasah (pengguna utama) | Kelola madrasah binaan, pemetaan mutu, program, supervisi, tindak lanjut, laporan |
| Koordinator Pengawas (opsional) | Rekap lintas pengawas — hanya via ekspor/impor berkas, bukan server |
| Admin lisensi (VPS) | Terbitkan kode aktivasi, kelola akun, cabut/perpanjang lisensi |

Catatan: multi-pengawas dalam satu instalasi tidak dijadikan default. Satu instalasi = satu
profil pengawas; pertukaran data antar pengawas dilakukan melalui berkas ekspor (`.simanja`).

## 3. Kebutuhan Fungsional per Menu

1. **Beranda** — ringkasan madrasah binaan, progres program, kunjungan terakhir, tindak lanjut
   yang lewat tenggat, status lisensi, pintasan.
2. **Madrasah Binaan** — CRUD profil madrasah (NSM/NPSN, jenjang, alamat, kepala, kontak, jumlah
   GTK/siswa, akreditasi), status binaan, arsip, impor/ekspor.
3. **Pemetaan Mutu** — asesmen awal kondisi manajemen per madrasah (domain/indikator, skor,
   bukti, catatan), peta kekuatan–kelemahan, prioritas pembinaan.
4. **Program Pengawasan** — rencana tahunan/semester per madrasah atau kelompok, jadwal
   kunjungan, sasaran, indikator, status pelaksanaan.
5. **Supervisi Manajerial** — pelaksanaan kunjungan: pilih program → pilih instrumen sesuai
   jenjang → skor indikator + bukti + temuan → narasi otomatis → rekomendasi; pengesahan.
6. **Tindak Lanjut dan Evaluasi** — RTL dari rekomendasi, penanggung jawab, tenggat, status,
   bukti verifikasi, pemantauan keterlambatan, evaluasi dampak.
7. **Laporan** — laporan per kunjungan, per madrasah, rekap semester/tahun; PDF A4 + Excel;
   tanda tangan; QR verifikasi lokal (opsional).
8. **Pengaturan** — identitas pengawas/instansi, format nomor, lokasi database, backup/restore,
   akun & lisensi, preferensi tampilan.

## 4. Kebutuhan Non-Fungsional

- **Local-first**: aplikasi tetap berfungsi penuh tanpa internet; internet hanya untuk
  aktivasi/verifikasi lisensi (dengan masa tenggang offline).
- **Data tidak keluar**: tidak ada pengiriman data supervisi ke VPS. Default: nol telemetri.
- **Penyimpanan**: hanya SQLite (file `.db` di disk pengguna). **Dilarang** localStorage /
  IndexedDB untuk data supervisi (termasuk preferensi — disimpan di tabel `pengaturan`).
- **Integritas**: transaksi atomik, foreign key aktif, mode WAL, migrasi skema berversi,
  audit log lokal untuk mutasi penting.
- **Keamanan**: `contextIsolation`, `sandbox`, `nodeIntegration:false`, CSP ketat, allowlist IPC,
  validasi input (zod), enkripsi at-rest opsional (SQLCipher) sebagai keputusan terpisah.
- **Portabilitas**: Windows 10+ (x64) dan macOS 12+ (arm64/x64). Database dapat dipindah lokasi
  dan di-backup menjadi satu berkas.
- **Keterpakaian offline di lapangan**: form supervisi cepat, keyboard-friendly, tidak bergantung
  font daring, ukuran installer wajar.
- **Bahasa**: seluruh UI Bahasa Indonesia.

## 5. Batasan Arsitektur yang Disepakati

| Aspek | Keputusan |
|---|---|
| Proyek | Baru, terpisah total dari aplikasi supervisi manajerial web yang lama |
| Platform | Electron (desktop) |
| Database | SQLite lokal |
| Pemisahan | Data supervisi lokal; VPS = akun, aktivasi, lisensi saja |
| Integrasi lama | Tidak ada perubahan pada aplikasi lama; tidak ada deploy VPS pada tahap ini |

## 6. Ruang Lingkup Tahap 0 (dokumen ini)

Analisis kebutuhan, pemeriksaan environment, pemilihan teknologi, struktur folder, arsitektur,
rencana tahap. **Tidak** membangun fitur, **tidak** menyentuh aplikasi lama, **tidak** deploy.

## 7. Pertanyaan Terbuka untuk Yanto

1. Instrumen resmi SI-MANJA 2027 (butir, rubrik, jenjang) — apakah memakai instrumen yang sama
   dengan SI-MANJA web (41 indikator versi `simanja-1.0`) atau disusun ulang?
2. Apakah aplikasi harus bisa membaca/mengimpor data hasil ekspor aplikasi lama?
3. Perlu enkripsi database (password saat buka aplikasi)?
4. VPS lisensi: pakai layanan yang sama (`api.pokjawasjember.com`) dengan namespace baru, atau
   layanan terpisah?
5. Prioritas rilis pertama: Windows dulu atau Windows + macOS bersamaan?
6. Bahasa pemrograman: TypeScript (rekomendasi) atau JavaScript agar seragam dengan aplikasi lama?
