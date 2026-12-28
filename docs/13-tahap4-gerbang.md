# Gerbang Tahap 3 sebelum Tahap 4

## Pemeriksaan awal
HEAD dan `stage3-verified` sama-sama `16e99b53abc26fe20de70ff166732aa7a35ed887`; working tree bersih saat mulai. Tag tidak dipindahkan/reset. Regresi awal typecheck/build/referensi32/integrasi15/15/17 semua exit0: `artifacts/verification-stage4/gate-stage3/commands.json`.

Peringatan Git: transcript percakapan sebelumnya masih memuat hasil percobaan commit `Author identity unknown` dan `fatal: unable to auto-detect email address`. Perintah tersebut berhenti sebelum membuat commit/tag. Percobaan berikutnya memakai identitas checkpoint historis melalui `git -c user.name=... -c user.email=...`, tanpa mengubah config, dan berhasil membuat commit16e99b5/tag. Log berkas terpisah kegagalan tersebut tidak ditemukan; kesimpulan ini berdasarkan output tool yang masih tersedia di percakapan, bukan dugaan dari config saat ini.

## Penguatan histori
- Baseline yang dirujuk prioritas tidak dapat diubah nilai/sumber/tahun/definisi/observasi/satuan/pembilang/penyebutnya. Catatan tambahan masih dapat diperbarui; audit UPDATE tetap dibuat.
- Prioritas yang dirujuk program_targets tidak dapat diedit/dihapus. Harus membuat prioritas baru bila membutuhkan versi baru.
- Sekolah yang punya baseline/prioritas/sasaran/kunjungan tidak dapat diganti identitasnya sampai revisi histori tersedia; arsip/aktifkan kembali tetap boleh dan tidak menghapus riwayat.
- Periode dipakai tidak dapat dihapus/diubah. Semua FK bawaan restriktif, bukan cascade. Schools tidak memiliki API hapus fisik.
- Uji fixture program_target membuktikan penolakan update/hapus baseline/prioritas/sekolah/period, downstream tetap ada, integrity_check ok dan foreign_key_check kosong.

`tests/integration/history-gate.cjs`: 18 grup lulus (17 regresi Tahap3 + 1 grup proteksi histori), exit0 setelah penguatan. Bukti `artifacts/verification-stage4/gate-stage3/history.log` serta `history-gate/integration.json`.

Scan browser storage src/out kosong; perbandingan 172 hash aplikasi lama identik; master DRAFT/24 indikator/hash konsisten dibuktikan regresi dan `integrity.json`. Gate terpenuhi untuk memulai implementasi Tahap 4, tetapi bukan klaim Tahap 4 selesai. Seluruh gate wajib diulang setelah integrasi migrasi/UI.
