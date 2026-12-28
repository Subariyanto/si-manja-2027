# SI-MANJA 2027 — Tahap 0: Rencana Pengerjaan Bertahap

Tanggal: 28 Desember 2026 · Pendekatan: inkremental, satu tahap = satu persetujuan

Prinsip: **jangan bangun semua fitur sekaligus**. Setiap tahap punya definisi selesai (DoD) dan
harus disetujui sebelum tahap berikutnya dimulai.

## Tahap 0 — Analisis & Arsitektur (SELESAI, menunggu persetujuan)
Keluaran: dokumen 01–06, pemeriksaan environment, rekomendasi teknologi.
DoD: Yanto menyetujui stack, struktur folder, dan arah arsitektur.

## Tahap 1 — Fondasi Aplikasi (kerangka jalan)
- Inisialisasi proyek: Electron 45 + electron-vite + React 19 + TS + Tailwind 4.
- Main/preload/renderer minimal; jendela dengan tema zamrud–putih–emas.
- SQLite: koneksi, PRAGMA, migrasi `001_init` (tabel `pengaturan`, `pengawas`, `audit_log`).
- Shell UI: sidebar 8 menu, halaman kosong berjudul, routing.
- IPC pertama: `app.info`, `pengaturan.get/set`.
DoD: `npm run dev` membuka jendela; `npm test` lulus; DB terbentuk di userData.

## Tahap 2 — Madrasah Binaan
- Skema `madrasah` + migrasi.
- CRUD + validasi + pencarian/filter jenjang & status.
- Impor CSV/Excel sederhana, ekspor.
DoD: 5 madrasah uji bisa dibuat/diubah/diarsipkan; uji unit + E2E alur dasar.

## Tahap 3 — Instrumen & Pemetaan Mutu
- Skema instrumen berversi (domain, indikator, rubrik 1–4, bukti).
- Importir instrumen dari JSON (agar isi butir bisa disahkan terpisah dari kode).
- Halaman Pemetaan Mutu: asesmen awal per madrasah, peta kekuatan/kelemahan.
DoD: pemetaan tersimpan, rekap per domain tampil, versi instrumen tercatat.
**Butuh keputusan Yanto:** sumber butir instrumen.

## Tahap 4 — Program Pengawasan
- Program tahunan/semester, item sasaran, jadwal kunjungan, status.
- Tampilan kalender/daftar + relasi ke madrasah.
DoD: program dibuat, item dijadwalkan, progres terlihat.

## Tahap 5 — Supervisi Manajerial (inti)
- Form kunjungan: pilih program → instrumen jenjang → skor + bukti + temuan.
- Narasi otomatis (kekuatan, kelemahan, prioritas), kunci setelah disahkan.
- Audit log + versi instrumen per kunjungan.
DoD: satu kunjungan lengkap dari draf sampai disahkan; data tidak bisa diubah setelah sah.

## Tahap 6 — Tindak Lanjut & Evaluasi
- RTL otomatis dari skor rendah + editor manual (PJ, tenggat, status, bukti verifikasi).
- Pemantauan lewat tenggat, evaluasi dampak.
DoD: status `selesai_terverifikasi` menolak tanpa bukti (uji unit).

## Tahap 7 — Laporan
- Laporan per kunjungan, per madrasah, rekap semester/tahun.
- PDF A4 (tanda tangan ganda) + Excel multi-sheet.
DoD: PDF/Excel terbentuk dari data nyata; uji snapshot struktur tabel.

## Tahap 8 — Akun, Aktivasi, Lisensi (VPS terpisah)
- Klien API: aktivasi, verifikasi berkala, masa tenggang offline.
- Penyimpanan token via safeStorage.
- **Tidak ada** endpoint pengiriman data supervisi (dijaga lewat uji kontrak).
DoD: aktivasi berhasil, offline tetap jalan, tidak ada payload data supervisi.

## Tahap 9 — Pengaturan, Backup, Polish
- Identitas instansi, format nomor, lokasi DB, backup/restore, tema.
- Pemeriksaan aksesibilitas, keyboard navigation, pesan error Bahasa Indonesia.
DoD: backup/restore terbukti; UI konsisten.

## Tahap 10 — Paket & Rilis
- Ikon Windows/macOS, electron-builder NSIS + DMG.
- GitHub Actions matrix build (windows-latest, macos-latest).
- Uji instalasi di mesin target; catatan rilis.
DoD: installer Windows & macOS terbentuk dari CI dan terpasang.

## Estimasi Relatif (bukan janji tanggal)

| Tahap | Kompleksitas | Perkiraan sesi kerja |
|---|---|---|
| 1 | Sedang | 1 |
| 2 | Rendah–sedang | 1 |
| 3 | Tinggi (data instrumen) | 2 |
| 4 | Sedang | 1 |
| 5 | Tinggi (inti) | 2–3 |
| 6 | Sedang | 1 |
| 7 | Tinggi (cetak) | 2 |
| 8 | Sedang (butuh VPS) | 1–2 |
| 9 | Rendah–sedang | 1 |
| 10 | Sedang (CI + mesin target) | 1–2 |

## Aturan Kerja

1. Tidak menyentuh aplikasi lama (`supervisi-manajerial`, `aplikasi-supervisi-jatim-v4`, dll).
2. Tidak deploy VPS pada tahap 0–7.
3. Setiap tahap: kode + uji + ringkasan laporan, lalu berhenti menunggu persetujuan.
4. Perubahan skema selalu lewat migrasi baru (tidak pernah mengubah migrasi lama).
