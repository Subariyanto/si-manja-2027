# Laporan Tahap 2 — Madrasah Binaan

## Fitur selesai
- Tambah/edit/detail delapan kolom identitas; nama, jenjang, status wajib. NSM/NPSN opsional dengan pemberitahuan, disimpan NULL saat kosong dan teks digit saat terisi.
- Duplikasi NSM/NPSN ditolak pada data aktif maupun arsip, nol awal tetap.
- Arsip/aktifkan kembali; tidak ada API/tombol hapus permanen. Relasi program/kunjungan tidak dihapus.
- Pencarian nama/NSM/NPSN/kepala, filter jenjang/status/arsip.
- Enam kartu jumlah madrasah aktif dan per jenjang; Beranda mengambil jumlah aktual melalui API SQLite.
- Detail membaca riwayat supervisi nyata dari visits; kosong menampilkan “Belum ada riwayat supervisi”. Fixture relasi pengujian hanya simulasi.
- Unduh template XLSX kosong dengan petunjuk, impor dialog native, validasi per baris, preview duplikat/invalid, checkbox konfirmasi, ringkasan berhasil/duplikat/gagal. Tidak menimpa data lama. Ekspor semua madrasah termasuk arsip berupa XLSX lokal.
- Repository/service/IPC allowlist, sender guard, Zod strict, prepared statements, audit mutasi lokal dan transaksi impor.

## Skema dan keamanan
Tidak ada perubahan skema/migrasi karena schools sudah memenuhi kebutuhan. Schema v1/master instrumen asli tidak berubah. Isolasi akun tetap di main. Tidak menggunakan browser storage, jaringan VPS, telemetry, upload Excel, atau sinkronisasi. Backup/enkripsi aktif tidak diimplementasikan pada Tahap 2. Ekspor Excel bukan backup database; ekspor identitas **tidak terenkripsi**, sehingga harus disimpan di lokasi privat dan tetap hanya data simulasi sampai perlindungan disahkan.

## Bukti uji
Hasil perintah dan exit code akhir: `artifacts/verification-stage2/commands.json`; stdout/stderr perintah `*.log`. Rincian skenario madrasah: `integration.json`. Regresi referensi 32 kasus dan integrasi fondasi 15 kasus dijalankan ulang, plus suite madrasah. Semua menggunakan direktori akun simulasi sementara, tidak memasukkan data madrasah nyata.

## Screenshot
- artifacts/tahap2-madrasah.png
- artifacts/tahap2-formulir.png
- artifacts/tahap2-impor.png

## Perbaikan selama pengerjaan
Payload edit tidak membawa archived ke schema input strict; filter kosong dinormalisasi; tabel memuat No.; Beranda memakai jumlah aktual. Audit dependency ExcelJS: override unzipper 0.12.5 dan uuid 11.1.1, audit runtime 0 temuan pada pemeriksaan akhir. Perubahan tidak mengubah arsitektur disetujui.

## Kendala/belum selesai
- Pengujian Linux headless dengan --no-sandbox pada harness; renderer sandbox setting tetap aktif. Installer Windows/macOS, dialog native nyata, ACL, signing/notarization belum diuji.
- Dialog file dimock di proses test agar fixture otomatis; produksi memakai Electron native dialog, bukan path raw dari renderer.
- Batas ukuran arsip membantu mitigasi, namun parser XLSX terisolasi dan pengujian hostile workbook lebih lanjut diperlukan sebelum produksi.
- Backup terenkripsi/restore, database aktif terenkripsi, crash/disk penuh, autentikasi/lisensi masih menunggu fase berikutnya. Data nyata belum diizinkan.
- Tidak ada import data aplikasi lama, deployment atau perubahan aplikasi lama. Pemetaan Mutu/Tahap 3 belum dimulai.

## Checkpoint
Checkpoint lokal diberi tag `stage2-verified` hanya setelah seluruh rerun akhir lulus. Tidak ada remote/push. Checkpoint Tahap1 tetap tersedia.

## Hasil akhir perintah
- npm run typecheck → exit 0.
- npm run build → exit 0 (main, preload, React renderer).
- npm run test:reference → exit 0, 32/32.
- xvfb-run -a npm run test:integration → exit 0, 15/15 regresi Tahap1.
- xvfb-run -a npm run test:schools → exit 0, 15/15 kelompok skenario Tahap2.
- node tests/verify-storage.cjs → exit 0.
- npm audit --omit=dev --json → exit 0, nol advisori runtime setelah override dependency.
- Perbandingan hash proyek lama → exit 0, 172 file identik.

### Cakupan suite Tahap 2
1. Tambah/edit seluruh kolom dan NULL opsional.
2. Validasi wajib/payload strict.
3. Tolak NSM/NPSN duplikat aktif/arsip.
4. Nol awal tetap teks.
5. Impor valid preview/konfirmasi.
6. Impor salah/duplikat/numeric identity.
7. Tolak tanpa konfirmasi/token palsu; hasil campuran 1 berhasil/2 duplikat/2 gagal; rollback paksa mempertahankan jumlah school dan audit.
8. Ekspor/template dapat dibaca ulang dan jumlah tepat.
9. Pencarian/filter.
10. Arsip/reaktivasi.
11. Relasi program/visit tetap, DELETE berelasi ditolak foreign key.
12. Restart tetap tersimpan.
13. Isolasi akun.
14. Beranda dan kartu per jenjang cocok dengan DB.
15. UI tambah, tabel, preview dan screenshot; persetujuan impor wajib.

Regresi Tahap1 adalah suite terpisah; total 32 + 15 + 15 = 62 skenario/kelompok otomatis lulus, selain typecheck/build/storage scan. Ini tidak membuktikan fitur supervisi Tahap3 sudah dikembangkan.
