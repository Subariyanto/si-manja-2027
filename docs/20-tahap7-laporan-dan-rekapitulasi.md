# Tahap 7 — Laporan, rekapitulasi, dan bahan eviden RHK

Status: **SELESAI DIVERIFIKASI LOKAL — tag `stage7-verified` dibuat setelah seluruh gerbang lulus; belum di-push atau di-deploy**.

## Batas pekerjaan
Hanya SIMULASI lokal dengan data fiktif. Master DRAF 8 komponen / 24 indikator bukan instrumen resmi. Tidak push/deploy, tidak mengubah aplikasi lama, dan tidak memulai Tahap 8. PDF/XLSX berupa file biasa belum terenkripsi, bukan backup database. Tidak ada tanda tangan elektronik, pengesahan RHK, upload data supervisi, bundel lampiran, atau integrasi e-RHK/MAGIS.

## Gerbang sebelum implementasi
Bukti baru: `artifacts/verification-stage7/gate-stage6/`.
- HEAD `fb36647f11389ce37bec9da6267633d440ed8f75` sama dengan `stage6-verified^{commit}`; tag annotated.
- Pemeriksaan Git dicatat per perintah beserta stdout/stderr/exit code. `git fsck` exit 0 dengan dangling tag lama yang tidak mengubah referensi tahap.
- 172 file legacy dan referensi master/schema diperiksa.
- Regresi ulang Tahap 1–6: **18 perintah, seluruh exit 0** (`regression/passed.json`).

## Cara menggunakan (4 langkah)
1. Buka **Laporan**, pilih jenis laporan, madrasah/periode dan filter kalender bila diperlukan.
2. Untuk hasil supervisi pilih kunjungan. Untuk RHK pilih kegiatan aktual secara eksplisit dan tinjau teks RHK terhadap SKP resmi.
3. Klik **Tampilkan pratinjau**, periksa label sumber, identitas, pembilang/penyebut, catatan dan rujukan. Jika sumber/filter berubah, buat pratinjau baru.
4. Konfirmasi peringatan privasi, pilih PDF atau Excel, lalu pilih lokasi melalui dialog native. File hanya dinyatakan sukses setelah penulisan dan metadata berhasil.

## Hasil akhir pengujian
- Regresi setelah implementasi: 17 perintah exit 0 di `final-regression/commands.json` (typecheck, build, reference dan 14 suite Electron); seluruh artefak historis dipertahankan byte-identik.
- Uji laporan Electron nyata: **21/21** pada `reports-test/run-l3o5RD/results.json`; log `implementation/reports-run-5.txt`. Kelima jenis PDF dan XLSX dibaca dengan pdfinfo/pdftotext/ExcelJS; lima screenshot UI, PDF panjang 12 halaman, angka 66,7%/75,0%, RTL 3/5, teks ID nol awal, dan formula literal diperiksa.
- Percobaan sebelumnya tetap disimpan: run 1 10/20, run 2 17/20, run 3 19/20, run 4 20/20. Perbaikan data uji: ID sekolah unik, perubahan sumber melalui arsip yang sah, pesan validasi Zod, serta pemeriksaan sentinel PDF melintasi pembungkusan baris. Tidak menyembunyikan percobaan gagal.
- Uji kegagalan metadata membuktikan file yang sudah tertulis tetapi gagal pencatatan **tidak** diklaim berhasil dan tidak menambah riwayat.
- Inspeksi visual render PDF halaman 1–2: header tabel diulang, teks catatan panjang berlanjut tanpa menimpa footer, margin konsisten. Ini bukan sertifikasi seluruh layout/native platform.
- Pemeriksaan keselamatan tambahan selesai: **11/11** lulus. Rangkaian akhir berurutan `final-verified-run` mencatat **20/20 perintah exit 0**, laporan Electron **24/24** (`reports-test/run-eqD54j`), safety **11/11**, build berhasil. Tag annotated `stage7-verified` menunjuk commit verifikasi lokal; tidak ada push/deploy/Tahap 8.

## Batas QA
Pengujian yang direncanakan menggunakan Electron nyata di Linux headless dengan dialog native dimock secara eksplisit. Pengujian native Windows/macOS, installer, signing, kerusakan listrik, akun/aktivasi VPS dan backup/restore terenkripsi bukan cakupan Tahap 7.

## Pemeriksaan tambahan dan koreksi visual
- Suite service SQLite tambahan `tests/integration/reports-safety.cjs`: 11/11 pada pemeriksaan awal; mencakup migrasi Stage6→Stage7 idempotent, kegagalan DDL rollback, penjaga migrasi, bukti hilang/rusak/symlink, agregasi berbobot, koreksi efektif dan RTL legacy v3 dikecualikan.
- Temuan visual nyata: tabel RTL 15 kolom dalam portrait terlalu sempit; PROGRAM dan RECAP membungkus kata secara berlebihan. PDF kini menampilkan tabel yang lebih dari 8 kolom sebagai rincian berlabel per baris dengan dua kolom Keterangan/Nilai, tanpa membuang data. XLSX tetap tabel kolom asli untuk analisis. Pengujian ulang setelah koreksi lulus sebelum tag.
- Analisis kegagalan per percobaan tersedia di `implementation/exec-failure-analysis.json`. Kegagalan tambahan penyusunan contact sheet adalah modul Python PIL tidak tersedia (exit 1); render PNG individual berhasil dan diperiksa langsung, bukan menggagalkan generator PDF.
- Run `final-all-stages` berhenti exit 1 di laporan (21/24): tiga kasus tambahan terlambat masuk memiliki masalah fixture: dua tes metadata memakai nama file sama sehingga dialog membatalkan overwrite sebelum INSERT; attachment membatalkan konfirmasi respons sehingga wajib dikonfirmasi ulang sebelum finalisasi; loader TypeScript current service memerlukan `mode: transform` untuk parameter property. Nama file dibuat unik, konfirmasi dilakukan melalui IPC resmi, dan loader diperbaiki tanpa mengurangi assertion. Bukti gagal tetap tersimpan. Rerun lengkap disimpan terpisah di `final-all-stages-2`.
- Pemeriksaan workbook memakai ExcelJS: struktur sheet, jumlah baris/kolom, wrap text, freeze, judul cetak berulang, orientasi kertas dan format string/numerik; Office/LibreOffice native tidak terpasang di lingkungan ini. Tampilan di Microsoft Excel desktop belum disertifikasi.
- Rerun 2 mencapai 23/24; satu kegagalan loader uji pada `export { RTLService as RtlService }` (bukan layanan). Transformasi CommonJS in-memory diperbaiki agar menghapus export alias sebelum kompilasi, sebagaimana loader suite safety yang lulus. Standar migrasi/immutability tetap sama.
- Inspeksi visual setelah perubahan tabel: lima halaman pertama tidak menunjukkan overlap/clipping tubuh tabel. Footer JSON sebelumnya dipotong secara sengaja oleh `.slice(0,210)` dan membingungkan keterlacakan; diganti rujukan jelas “Sumber lengkap pada isi laporan”, sumber lengkap tetap dicetak di isi. Heading rincian kini dihindarkan dari pemisahan dengan tabel. RHK delapan kolom tetap lebih padat; landscape tersedia, tidak ada clipping yang teramati.

## Verifikasi akhir
- Tanggal pencatatan: 31 Desember 2026 (UTC), isolasi profil SIMULASI.
- `final-verified-run/commands.json`: 20 perintah, semuanya exit 0; integrity.json: 172 file legacy tidak berubah, tidak ada browser storage, referensi master/schema byte-identik, enam tag Tahap 1–6 tidak berubah.
- Laporan Electron 24/24 pada `reports-test/run-eqD54j/results.json`; safety 11/11. Render halaman pertama lima PDF diperiksa ulang dan tidak tampak overlap, clipping, atau footer terpotong.
- Bukti gagal di `final-all-stages`, `final-all-stages-2`, dan run laporan lebih awal tetap disimpan. Tidak ada sertifikasi tampilan native Windows/macOS atau aplikasi Office, dan tidak ada klaim kesiapan produksi.
