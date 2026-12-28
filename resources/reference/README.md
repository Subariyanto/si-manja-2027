# SI-MANJA 2027 — Tahap 3
## Rancangan database fisik lokal dan paket pengembangan OpenClaw
Disiapkan untuk Subariyanto, S.Pd., M.Pd.I. (Ketua Pokjawas Madrasah Kabupaten Jember), 28 Desember 2026.

**Status:** rancangan teknis dan prototipe uji skema, bukan installer dan bukan rilis produksi. Instrumen Tahap 2 tetap berstatus draf telaah substansi; aplikasi produksi lama tidak disentuh. Ketentuan hukum terkait SPMI, harmonisasi jabatan fungsional, dan BOS periode 2027 tetap perlu validasi.

## 1. Isi paket dan cara memulai
| Berkas | Fungsi |
|---|---|
| schema.sql | Skema SQLite v1: 25 tabel, 1 view metrik, 45 trigger; database baru saja. |
| master.json | Salinan master Tahap 2, 8 tema/24 indikator, 20 rujukan; tidak berisi hasil supervisi. |
| db_reference.py | Referensi operasi inti dengan Python standard library. Bukan backend aplikasi siap produksi. |
| test_schema.py | Uji lokal mandiri menggunakan data fiktif dan direktori sementara. |
| HASIL_UJI.txt | Hasil aktual pengujian dalam lingkungan pengembangan. |
| PROMPT_OPENCLAW.md | Instruksi implementasi untuk OpenClaw. |
| README.md | Ketentuan desain dan rencana uji penerimaan. |

Ekstrak paket di folder pengembangan BARU. Jalankan `python test_schema.py` (Python 3 dengan SQLite yang mendukung JSON); pada Windows bisa gunakan `py -3 test_schema.py`. Hasil yang diharapkan: 32 uji lulus. Tidak ada koneksi internet, perubahan database riil, atau penyimpanan data simulasi permanen. Tes menggunakan SQLite 3.55.0; versi runtime aplikasi final harus diuji tersendiri. Jangan membuka/migrasikan basis data lama dengan skrip ini.

## 2. Keputusan arsitektur
- Rekomendasi tahap ini: SPA lokal (teknologi frontend bebas sesuai workflow OpenClaw) dibundel ke Electron. Main process memiliki akses DB/FS. Renderer tidak punya akses Node maupun database langsung. Preload hanya menyediakan API terketik yang sempit (satu metode per operasi), validasi argumen dan pengirim di main process, sandbox/contextIsolation aktif, nodeIntegration mati, CSP ketat, tolak navigasi/pop-up tak dipercaya. Tidak memuat kode remote di renderer yang memiliki bridge. Referensi resmi: [Electron Context Isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation), [Electron Security](https://www.electronjs.org/docs/latest/tutorial/security).
- Aplikasi menggunakan driver SQLite kompatibel dan versi runtime terkunci; pilih saat implementasi berdasarkan kecocokan native build Windows/macOS. Gunakan satu pemilik database/antrean transaksi per profil, lock antaraplikasi, busy timeout, WAL pada disk lokal, synchronous FULL dan foreign_keys ON setiap koneksi. Tanggal kalender menggunakan zona Asia/Jakarta bila relevan; timestamp audit UTC dengan ISO 8601; validasi tanggal riil di service.
- VPS hanya akun, autentikasi, lisensi/aktivasi, sesi, info versi (bukan hasil supervisi). Akun pengawas dan Super Admin seperti Tahap 1; administrator tidak mendapat akses substansi lokal. Identitas akun stabil diberikan server terverifikasi, bukan nama pengguna bebas.
- Login awal online. Sesi offline memerlukan token/lisensi bertanda tangan yang divalidasi lokal (masa berlaku disepakati kemudian); kredensial sensitif di keychain OS; jangan simpan password plaintext. Lisensi habis tidak menghapus data. Kebijakan akses baca/ekspor saat kedaluwarsa perlu disepakati, jangan mengunci data milik pengawas secara permanen.
- Multi-device = login akun sama pada banyak perangkat, **data tidak sinkron otomatis**. Pindah data melalui backup-restore terotorisasi. Situs web biasa saja tidak cukup untuk SQLite fisik lokal; situs domain dapat menjadi halaman masuk/unduh installer, bukan database substansi.

## 3. Folder fisik
Default Windows: `%LOCALAPPDATA%/SI-MANJA/Profiles/<account-key>/`.
Default macOS: `~/Library/Application Support/SI-MANJA/Profiles/<account-key>/`.
Gunakan account-key turunan hash dari ID akun server stabil, bukan username, dan verifikasi db_meta.account_id ketika membuka. Jangan percaya path/ID dari renderer. Buat otomatis dan berikan ACL privat/izin sesuai OS, hindari folder jaringan atau sinkronisasi cloud. Folder dapat dipindahkan ke hard disk/SSD lokal pilihan melalui alur pindah yang terverifikasi, bukan mengubah path secara bebas saat DB aktif.

    Data/simanja.db
    Data/simanja.db-wal  (muncul saat digunakan)
    Data/simanja.db-shm
    Bukti/<UUID>.<ekstensi-yang-diizinkan>
    Backup/<tanggal-waktu>.simanja
    Laporan/
    Log/            (log teknis tanpa isi supervisi)

Jangan menghapus WAL/SHM secara manual. Database aktif SQLite standar **belum terenkripsi pada tingkat file** dalam desain dasar; gunakan akun OS privat dan enkripsi disk OS untuk perlindungan, pertimbangkan SQLCipher teruji bila ingin enkripsi database aktif. Backup produksi wajib terenkripsi. Pengguna perlu memahami bahwa membuka data pada OS yang sudah tidak terproteksi tetap berisiko.

## 4. Model relasional
Semua ID transaksi dan file memakai UUID; ID indikator stabil SM01–SM24; NSM/NPSN berupa teks (nol awal dipertahankan; nilai kosong disimpan NULL), tahun akademik/periode terpisah. Master disimpan sebagai JSON utuh dengan hash SHA-256 dan salinan item per versi; versi rujukan yang sudah dipakai tidak diubah.

| Tabel | Arti/relasi |
|---|---|
| db_meta | Identitas satu akun pemilik DB. |
| supervisor_profile | Profil pengawas dan jenjang; bukan pembatas hak 3P. |
| schools, periods | Profil binaan dan periode akademik; arsip, bukan penghapusan keras. |
| instrument_versions, master_indicators | Versi master dan butir yang utuh; master JSON memuat rubrik, 20 rujukan, bukti, pilihan catatan. |
| baseline, priorities | Sumber data, definisi, pembilang/penyebut, kondisi awal, masalah/akar/prioritas/target. |
| programs, program_targets, rpm | Program periode, sasaran per madrasah dan jadwal RPM. |
| visits, visit_activities | Kegiatan luring/daring/campuran, versi instrumen, lingkup, pemantauan, penilaian, pembinaan dan kaitan SPMI. |
| responses | 24 baris per kunjungan (termasuk luar lingkup), status, skor, bukti, catatan, konfirmasi, revisi. |
| files, response_files | Metadata dan relasi bukti fisik lokal. |
| findings | Temuan terkonfirmasi dan rekomendasi; dikaitkan dengan respons. |
| rtl, rtl_progress, rtl_verification, verification_files | Rencana per temuan, PIC, target, progres, hasil verifikasi dan bukti. |
| contributions | Kontribusi kolaborasi pengawas dan keluaran nyata; bukan pengakuan jenjang otomatis. |
| report_snapshots | Snapshot substansi final yang tidak dapat ditimpa; master, profil, respons, angka, aktivitas, temuan, RTL saat final. |
| audit_log, backup_history | Riwayat kejadian minimum dan hasil backup lokal. |

Metrik mutu sumber resmi (Rapor Pendidikan) tidak dicampur dengan skor lokal; profil TKA internal diberi label internal. RA menggunakan sumber sesuai konteks. Tidak ada pemeringkatan madrasah otomatis. Master JSON tetap merujuk regulasi, tidak mengganti instrumen resmi. Untuk laporan evolusi RTL setelah kunjungan final, buat snapshot laporan pemantauan terpisah dengan tanggal (fitur tahap laporan nanti); jangan ubah snapshot asli.

## 5. Kontrak operasi service lokal (usulan)
Semua akses renderer menggunakan API sempit, parameter terstruktur; main mendapat profile aktif dari sesi terverifikasi. SQL parameterized, tidak menerima SQL raw/path raw dari renderer. Kembalikan kode error yang aman: VALIDATION, REVISION_CONFLICT, DISK_FULL, PERMISSION, DB_BUSY, ACCOUNT_MISMATCH; jangan kirim isi database ke server/log error.

| Operasi | Ketentuan |
|---|---|
| profile.open() | Buat DB baru hanya jika benar-benar belum ada; validasi versi, akun dan integritas. Jika DB gagal buka: tampilkan pemulihan, jangan buat DB kosong diam-diam. |
| master.import() | Validasi schema, 24 indikator, referensi, versi, hash, template; import atomik. Master baru tidak menimpa versi lama. Materi draf hanya untuk piloting. |
| school.save(), baseline.save(), program.save(), rpm.save() | Validasi data/akun, transaksi dan audit; referensi silang madrasah/periode harus konsisten. |
| visit.create() | Buat metadata dan seluruh 24 baris BT sekaligus; in_scope menandai pilihan; lingkup parsial membutuhkan alasan. |
| response.saveDraft(visitId, indicatorId, expectedRevision, fields) | Debounce 300–500 ms sebagai usulan. Satu perubahan tersimpan dengan transaksi, increment revision, optimistic concurrency dan audit; reset confirmed. |
| response.confirm(visitId, indicatorId, expectedRevision) | Aksi eksplisit, validasi status/bukti/narasi; skor 3 perlu bukti perubahan dan hasil. |
| evidence.attach(), evidence.remove() | Validasi jenis/ukuran/akses, salin ke staging, hash, path aman; commit metadata+link secara konsisten; reset konfirmasi terlebih dahulu. |
| visit.finalize() | Validasi cakupan, konfirmasi, master approved, integritas bukti, profil dan aktivitas faktual. Buat snapshot dan ubah state dalam satu transaksi atomik; jangan mencetak laporan resmi dari master draf. Simulasi berlabel. |
| rtl.save(), rtl.addProgress(), rtl.verify(), rtl.close() | PIC dan target nyata; tutup hanya setelah verifikasi terbaru TERCAPAI terkonfirmasi. Kegagalan atau belum terukur tidak ditutup sebagai tercapai. |
| report.export() | Ambil snapshot final; render PDF/Excel lokal, pilih folder melalui dialog native bila perlu. |
| backup.create(), backup.restore() | Lihat alur di bawah. Tidak mengunggah file ke VPS. |

Catatan UI: saat skor/status dan bukti dipilih, saran catatan yang cocok dapat muncul sebagai draf. Dropdown filter per indikator dan skor, pilihan manual tersedia. Jangan mengarang bukti, catatan, tanda tangan, verifikasi atau fakta kunjungan. Mengubah nilai/bukti termasuk lampiran membatalkan konfirmasi. Jika respons draf sudah punya temuan, service harus memandu kaji ulang/keluarkan temuan draf yang belum terkait RTL dahulu; bila sudah ada riwayat RTL jangan hapus bukti historis, selesaikan dengan koreksi/revisi terkait sesuai kebijakan. Respons final dikoreksi melalui kunjungan draf baru bertaut correction_of, bukan menimpa.
Simpan asli setiap lampiran dengan hash, deduplikasi opsional per akun; tidak perlu unggah bukti jika referensi tertulis cukup. Cegah path traversal, symbolic link, junction dan akses keluar root, validasi file type/extension/size. File fisik yang dirujuk snapshot final tidak dihapus. Saat attach, salin ke staging pada disk yang sama, sync lalu rename atomik; tulis metadata/link transaksi. Crash dapat meninggalkan file yatim, bukan catatan sukses palsu. Rekonsiliasi file yatim/metadata hilang saat startup, tahan penghapusan bila snapshot/backup merujuk.

## 6. Skor dan penyimpanan otomatis
- BT (awal), BB (bukti belum cukup), TR (tidak relevan) tidak memiliki skor numerik. BB/TR wajib alasan saat konfirmasi. Skor 0 hanya jika ketidakterlaksanaan terkonfirmasi; 3 memerlukan hasil/perubahan terverifikasi.
- View visit_metrics menghitung nilai yang **sudah dikonfirmasi** dalam lingkup. Capaian = 100 * jumlah skor numerik / (3 * jumlah numerik). Cakupan = 100 * jumlah numerik / jumlah indikator relevan. TR dengan alasan terkonfirmasi tidak masuk penyebut; BT dan BB tetap masuk. Lingkup parsial harus terlihat; penyebut nol menjadi null ("belum dapat dihitung"). 1, 2, 3, BB = 66,7% dan 75%.
- Saat pengguna mengisi: tampilkan "Menyimpan…" sampai commit sukses, "Tersimpan" + waktu aktual ketika benar; simpan ulang hanya revisi yang tepat. Jangan tampilkan sukses bila transaksi gagal. Flush antrean ketika pindah menu/tutup; jika gagal, beri opsi ulang atau batal keluar. Saat crash, pulihkan commit terakhir, bukan input yang belum sempat disimpan. Gunakan pola transaksi untuk data lintas tabel, bukan banyak update tanpa atomisitas.
- Finalisasi terpisah dari autosave; BT/BB boleh ada bila pengguna mengakui cakupan parsial dan laporan menampilkan status tersebut; tidak ada fakta unconfirmed. Draf instrumen hanya dapat menghasilkan snapshot simulasi; final produksi setelah master disahkan secara lokal oleh pemilik sesuai hasil validasi substansi.
- DB triggers dan checks tidak menggantikan service validator. Referensi Python memodelkan operasi inti/tes, belum merupakan UI, otorisasi produksi, file manager, audit komprehensif, enkripsi backup atau installer. Audit lokal berguna untuk riwayat, bukan bukti anti-manipulasi jika pengguna menguasai berkas DB.

## 7. Backup/restore produksi (spesifikasi, belum diimplementasikan)
- Jadwal usulan: satu cadangan otomatis sehari setelah perubahan, saat aplikasi aktif; pengingat jika belum berhasil dalam 24 jam; backup manual kapan saja. Jangan menyatakan backup otomatis saat aplikasi tak berjalan tanpa scheduler OS. Retensi usulan 7 harian + 4 mingguan, hanya hapus setelah cadangan baru sukses dan kebijakan disetujui. Salin berkala ke drive terpisah, bukan hanya disk yang sama.
- Hentikan sementara save/attach/GC dengan lock eksklusif aplikasi; flush antrean. Gunakan SQLite Online Backup API, bukan copy simanja.db mentah saat aktif/WAL, lalu cek integrity_check dan foreign_key_check. Sertakan file yang dirujuk snapshot, master dan manifest pemilik/versi/schema/file path/ukuran/hash; validasi setiap file. Sumber: [SQLite Backup API](https://www.sqlite.org/backup.html).
- Format .simanja: arsip konsisten terenkripsi AES-256-GCM menggunakan library kriptografi yang teruji, nonce unik tiap enkripsi; kunci diturunkan dari passphrase dengan scrypt/Argon2id dan salt acak, metadata versi/KDF/nonce dilindungi AAD. Batas KDF dan ukuran untuk melawan resource exhaustion. Backup otomatis memerlukan persetujuan penyimpanan kunci di OS keychain, bukan password di database/JS. Passphrase pemulihan wajib disiapkan; kehilangan passphrase bisa membuat backup tak dapat dipulihkan. Catat hash arsip, waktu, sukses/gagal. Jangan komit cadangan plaintext sebagai backup pengguna.
- Restore: pilih arsip melalui dialog native; validasi ukuran dan format; autentikasi/dekripsi, staging privat, larang traversal, symlink, duplikat nama; validasi manifest, hash semua file, account_id, versi DB, integritas SQLite dan relasi. Akun berbeda/versi lebih baru ditolak (bukan merge diam-diam). Verifikasi sebelum mengganti aktif. Backup kondisi lama, tutup DB, pindahkan folder lama ke quarantine dan staging menjadi aktif dengan jurnal pemulihan/waktu crash; jika gagal rollback ke lama. Jalankan integrity check setelah reopen. Hapus staging aman sejauh OS memungkinkan. Tidak boleh overwrite sumber lama sebelum validasi.
- Uji Tahap 3 hanya membuktikan snapshot SQLite utuh melalui API dan buka staging dengan data fiktif; enkripsi, bundel lampiran, restore atomik, serta salah passphrase masih pekerjaan implementasi.

## 8. Uji penerimaan sebelum peluncuran
Referensi schema lulus tes dalam HASIL_UJI.txt. OpenClaw wajib menambah tes nyata berikut.
1. Windows dan macOS: install, login, pembuatan folder otomatis, input, tutup, restart, hapus cache browser/simulasikan update, data tetap ada.
2. Disk penuh/izin ditolak/busy, crash selama commit atau salin lampiran, konflik dua tab/window, rollback transaksi. Tak ada label sukses palsu.
3. Profil berbeda tidak bisa membuka DB/bukti yang lain; auth online/offline, lisensi kedaluwarsa, account mismatch, cek trafik jaringan hanya akun/aktivasi/versi; tidak ada data supervisi/lampiran ke VPS.
4. Master baru, migrasi data lama melalui staging dan backup, versi tak didukung, final snapshot tetap; keluaran simulasi tak diklaim resmi.
5. Backup benar/salah passphrase, arsip rusak, file hilang/tamper, akun salah, path traversal, crash saat restore, gagal storage; data lama selamat. Uji enkripsi dan ACL.
6. Validasi substansi dengan pengawas RA/MI/MTs/MA/MAK, skenario negeri/swasta, lingkup penuh/parsial, catatan manual dan RTL terukur.

## 9. Batas dan keputusan berikut
Paket ini siap menjadi acuan kode dan tes untuk Tahap 4 desain UI/SRS dan implementasi. Jangan deploy ke domain produksi dulu. Linux hanya lingkungan tes prototipe; installer Windows/macOS, driver native dan keychain belum diuji. Opsi Electron, lokasi default, frekuensi retensi dan mekanisme lisensi offline adalah rekomendasi, bukan pilihan final Bapak. Validasi substansi master dan pengujian aplikasi nyata merupakan syarat rilis.
