# Tahap 3 — Instrumen dan Pemetaan Mutu

## Status
Selesai diverifikasi lokal dengan data simulasi di Linux headless. Bukan rilis produksi. Tidak deploy/push, tidak masuk Tahap 4. Checkpoint sebelumnya `stage2-verified` (8353687).

## Implementasi
- Master read-only dari paket yang dicocokkan terhadap SQLite: DRAFT, 8 komponen, SM01–SM24, 96 rubrik, 120 opsi catatan, 133 opsi bukti, 20 rujukan. Hash dan item SQLite diverifikasi; tidak ada respons/skor supervisi baru.
- CRUD periode: tahun ajaran berurutan, semester 1/2, tanggal kalender valid. Periode berelasi tidak boleh dihapus atau diubah dimensinya.
- Data Awal Mutu: CRUD, detail, pencarian/filter, sumber dan rujukan wajib, angka nullable, observasi teks wajib bila angka kosong. Angka nol eksplisit dipertahankan. TKA internal ditolak untuk RA dan dibedakan dari Rapor Pendidikan resmi.
- Analisis/Prioritas: kaitan baseline harus madrasah/periode sama; lingkup edit tidak dapat dipindah. Kelengkapan akar masalah, baseline, target dan tenggat ditampilkan. Baseline berelasi tidak dapat dihapus.
- Ringkasan: hitungan catatan aktual, headline madrasah aktif; arsip ditandai di daftar. Tidak ada ranking, skor mutu agregat atau imputasi angka. Perbandingan hanya untuk jenjang/sumber/tahun/satuan/definisi yang sama dan minimal dua madrasah berbeda. Kelompok dengan lebih dari satu pengamatan per madrasah dihilangkan (tidak memilih/mengagregasi nilai secara diam-diam). Definisi/satuan tidak dipetakan secara semantik; kesetaraan substansi tetap perlu pemeriksaan pengawas.
- XLSX lokal: template kosong, preview dan konfirmasi token 15 menit terikat madrasah/periode; maksimal 8 token independen. Konfirmasi mengonsumsi token termasuk ketika transaksi gagal. Duplikat tidak menimpa, hasil batch dan audit atomik.
- Impor maksimal 10 MB, 5000 baris, 10 kolom, 300 anggota ZIP; batas aktual dekompresi 20 MB/anggota dan 40 MB total, verifikasi metadata, parsing buffer yang sama. Sel objek/formula/hyperlink ditolak. Kolom ekstra ditolak agar kolom madrasah/periode tidak disalahartikan sebagai scope impor.
- Ekspor baseline dan ringkasan memakai penulisan staging/rename lokal, ekstensi XLSX wajib. XLSX biasa **tidak terenkripsi**.

## Keamanan dan keputusan skema
SQLite per akun, IPC allowlist/guard pengirim, Zod strict, parameterized SQL; tidak ada browser storage atau telemetry. Tidak ada perubahan skema/migrasi/master. Pemeriksaan duplikat manual/DB/impor kini konsisten untuk trim/case ASCII pada rujukan dan definisi; masalah prioritas juga diperiksa trim/case ASCII.

Pemeriksaan dan penulisan berada dalam transaksi sinkron better-sqlite3 di proses main tunggal; handler tidak melakukan await di antara check dan insert. Dengan jalur aplikasi ini, eksekusi tidak reentrant. Belum ada unique index bisnis tambahan: pengeditan DB langsung di luar aplikasi atau restorasi tidak tervalidasi **tidak didukung**. Sebelum produksi perlu mempertimbangkan migrasi unique index, validasi backup/restore dan penguncian multi-instance; jangan menganggap DB tahan modifikasi eksternal. Normalisasi Unicode/semantik tidak diterapkan.

## Bukti verifikasi
`artifacts/verification-stage3/commands.json`: semua delapan gate exit 0:
1. Typecheck.
2. Build main/preload/renderer.
3. Referensi 32/32.
4. Integrasi Tahap 1: 15/15.
5. Integrasi Tahap 2: 15/15.
6. Integrasi Tahap 3: 17/17 grup.
7. Scan storage source dan bundle: tanpa localStorage/sessionStorage/IndexedDB.
8. Perbandingan SHA256: 172 file aplikasi lama tidak berubah.

Tes Tahap 3 meliputi CRUD/validasi, zero-vs-missing, RA/TKA, scope, periode terpakai, duplikat, rollback baseline+audit dengan trigger gagal, penolakan token setelah kegagalan, dua preview independen, formula/kolom ekstra, ekspor ringkasan, filter dan edit UI dari semua madrasah, persistensi restart dan isolasi akun. Daftar kasus rinci di `integration.json` dan `gate-6.log`.

Screenshot diperiksa: `artifacts/tahap3-data-awal.png` dan `artifacts/tahap3-master-instrumen.png`. Tabel data awal memiliki scroll horizontal pada layar 1200px agar kolom tidak dipotong secara permanen. Artefak regresi terbaru disimpan di subfolder `verification-stage3/regression`; bukti historis Tahap 1–2 dipertahankan.

## Batas sebelum produksi
Belum QA native Windows/macOS, signing/installer target, enkripsi DB, backup terenkripsi, autentikasi/aktivasi VPS, recovery disk-full/crash, atau uji beban adversarial lengkap. Batas XLSX mengurangi risiko tetapi bukan bukti parser kebal semua arsip berbahaya. Gunakan data simulasi saja. Tahap 4 tetap menunggu persetujuan eksplisit.
