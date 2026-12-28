# Tahap 4 — Program Pengawasan dan RPM

## Status
Selesai diverifikasi lokal, data SIMULASI, Linux headless. Bukan persetujuan produksi; tidak ada push/deploy atau implementasi Tahap5. Checkpoint lokal: `stage4-verified` (commit dapat diperiksa melalui git). Gerbang awal: docs/13-tahap4-gerbang.md.

## Fungsi
Empat tab: Program Pengawasan; Sasaran dan Target; RPM dan Jadwal; Ringkasan dan Cetak. Program semester DRAFT/ACTIVE/CLOSED, objective dan sasaran terukur/diverifikasi diperlukan sebelum aktivasi, konfirmasi dan alasan perubahan status. CLOSED hanya penutupan administratif, bukan klaim tercapai.

Sasaran bersumber pada prioritas/baseline yang benar sekolah+periode. Pemilihan banyak prioritas harus preview/konfirmasi; token15menit maksimum8, dikonsumsi sebelum transaksi; batch+audit rollback atomik; unique program+priority non-null. Sasaran khusus tanpa prioritas memerlukan alasan dan tetap harus dilengkapi sebelum aktivasi. Angka kosong bukan nol. Target tidak mengubah fakta sumber. Konflik duplicate ditolak eksplisit `DUPLICATE`, bukan hanya galat SQL umum.

RPM: identitas dari scope target, tujuan editable, fungsi3P, metode, langkah, peserta rencana, keluaran, ukuran keberhasilan, bukti yang direncanakan; tanggal nullable dalam periode. RPM bertanggal wajib lengkap. Konflik tanggal lintas program/madrasah diperingatkan, bukan dilarang. Program ACTIVE hanya mengizinkan penjadwalan ulang beralasan pada RPM yang belum punya kunjungan; CLOSED immutable. Tidak ada penulisan visits/responses, hasil, skor, bukti aktual atau tanda tangan otomatis.

Ringkasan periode/tahun kalender/tahun pelajaran: dedup berdasarkan ID, jumlah perperiode dan sekolah unik, program/status, bulan jadwal, RPM belum terjadwal, sekolah tanpa sasaran; tahun kalender memakai periode beririsan tetapi tanggal RPM dibatasi tahun pilihan. Sasaran periode beririsan dihitung sekali dan tidak dialokasikan sebagai capaian tahunan. Label cakupan belum lengkap berdasarkan periode/program/jadwal. Bukan ranking atau agregasi nilai mutu. Contoh orientasi Muda/Madya/Utama hanya saran opsional, bukan ketentuan jabatan/angka kredit.

Ekspor lokal melalui native dialog: PDF A4 landscape dan XLSX Program Tahunan/Semester/Matriks/RPM/Jadwal. Label RENCANA/SIMULASI, rujukan sumber pada matriks/detail RPM, tanda tangan kosong, writer atomik. PDF Chromium sandbox+CSP tanpa skrip/jaringan. File ekspor **tidak terenkripsi**. Pembatalan dialog tidak menyimpan file. Preview dokumen berbentuk ringkasan/matriks dalam aplikasi; bukan editor WYSIWYG.

## Migrasi dan histori
Migrasi kanonik v1→v2 menambah kolom planning/revision dan unique index, transaksi tunggal; v1 packaged SQL dan master tidak diubah. Hash migrasi diverifikasi saat buka; user_version2. Uji upgrade database Tahap3, rollback DDL karena duplicate existing, hash tamper fail-closed. Tidak menghapus data untuk melewati migrasi gagal.

Optimistic revision, Zod strict, parameterized SQL, main IPC guard, audit, account isolation, FK composite tetap berlaku. Referensi baseline/prioritas/sekolah/periode dan program/target/RPM memblokir mutasi histori sesuai dependensi; tidak ada cascade. Edit draf program ditolak bila RPM merujuk; target dirujuk RPM tidak dapat diedit/hapus. Kontrol UI hanya kenyamanan, aturan utama di service. DB edit/restore eksternal tetap unsupported.

## Bukti aktual
`artifacts/verification-stage4/final/commands.json`: 9 perintah exit0:
- typecheck, build; reference32/32;
- integrasi Tahap1 15/15 (schema assertion diperbarui2; hash v1 tetap diuji);
- Tahap2 15/15; Tahap3 17/17; history gate18/18;
- planning12 grup: upgrade, MA+RA, CRUD/status/preview/target/RPM, konflik, summary, ekspor, UI, restart/akun/integrity;
- planning-safety10/10: migration rollback/hash, baseline incomplete, stale preview/archive, batch rollback+audit, duplicate, tanggal/3P, histori, scope FK, visit reference.

Setelah review UI, diperbaiki flex shrink fieldset3P agar tidak tertutup kontrol Metode; preview target kini memuat sumber/tahun/ref baseline. Typecheck/build/planning12/safety10 diulang exit0 (`build-review.log`, `planning-review.log`, `safety-review.log`). Empat screenshot `program.png`, `target.png`, `rpm.png`, `summary.png`; `sample-rpm.pdf`, teks ekstraksi PDF, `sample-matrix.xlsx` diperiksa pengujian. PDF satu halaman A4, tanpa JavaScript, tidak terenkripsi.

`final/integrity.json`:172 file legacy identik, src/out tanpa browser storage, master hash identik stage3. Pemeriksa pertama salah basis relatif path, kemudian diperbaiki absolute workspace dan dijalankan ulang; bukan perubahan aplikasi lama. `runtime-audit.json`: npm audit omit-dev0 kerentanan terlapor, bukan jaminan keamanan menyeluruh. Bukti Tahap1–3 dikembalikan byte-identik checkpoint; hasil regresi terbaru disimpan di `verification-stage4/regression`.

## Batas dan tindak lanjut produksi
Belum native Windows/macOS QA, installer/signing, enkripsi DB dan backup terenkripsi, VPS auth/lisensi, crash/disk-full/recovery/ACL, restore tervalidasi dan multiinstance lock. Data simulasi saja; master8/24 tetap DRAFT. Tahap5 Supervisi Manajerial belum dibuat. Berhenti setelah checkpoint, menunggu izin berikutnya.
