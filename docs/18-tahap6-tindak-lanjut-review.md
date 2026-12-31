# Tahap 6 — tindak lanjut review sebelum checkpoint

Status: **SELESAI dan terverifikasi** — keenam temuan direproduksi lalu diperbaiki di Tahap 6A, UI Electron dan regresi Tahap 1–6 lulus di Tahap 6B. Hasil aktual: `docs/19-tahap6-hasil.md` dan `artifacts/verification-stage6b/final/`. Dokumen ini dipertahankan sebagai catatan temuan awal.

Pemeriksaan ulang UI: label OPEN/CLOSED, lampiran native, pembatalan chooser, pilihan kandidat eksplisit dan simanjaRTLFlush ditemukan di RTLPage.tsx. Typecheck ulang exit 0. Pengujian Electron UI masih diperlukan.

Temuan telaah statis yang harus direproduksi dan diselesaikan sebelum checkpoint:

1. Guard SQL closure belum membuktikan semantik numeric/comparability/chronology dan binding snapshot; jangan menganggap keberadaan JSON/hash sebagai bukti sah. Tambahkan pengujian SQL adversarial dan penguatan otorisasi closure melalui layanan tepercaya.
2. Progres/koreksi baru pada tanggal sama setelah verifikasi mungkin tetap mengizinkan closure memakai verifikasi sebelumnya. Bind verifikasi ke revisi/urutan progres yang ditelaah dan wajibkan verifikasi baru.
3. RTL historis v3 tanpa origin/target/closure terpercaya menyebabkan list/detail gagal. Sediakan tampilan legacy hanya-baca tanpa membuat bukti historis fiktif.
4. Kondisi comparability target belum dibandingkan dengan kondisi aktual secara memadai.
5. Revision evaluasi berdasarkan sequence snapshot tidak mendeteksi mutasi data evaluasi setelah ditelaah. Gunakan token perubahan domain/digest cakupan dan periksa dalam transaksi.
6. Verifikasi perlindungan INSERT OR REPLACE pada tabel append-only, termasuk effective recursive_triggers. Tambahkan pengujian penggantian identitas tanpa melemahkan constraint.

Temuan di atas berasal dari inspeksi kode, belum seluruhnya direproduksi. Hasil awal workflow 13, safety 12, evidence 6 tidak menutup celah cakupan ini. Tidak ada klaim siap produksi, push/deploy, atau Tahap 7.
