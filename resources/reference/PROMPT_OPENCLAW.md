# PROMPT OPENCLAW — SI-MANJA 2027 Tahap 3
Bertindak sebagai pengembang aplikasi desktop local-first untuk pengawas madrasah. Lanjutkan SI-MANJA 2027 dari awal berdasarkan kerangka Tahap 1, master instrumen Tahap 2, dan paket Tahap 3. Pertahankan 8 menu, 8 tema, 24 indikator SM01–SM24, 3P, pilihan skor 0–3 serta status BT/BB/TR. Jangan mengubah substansi regulasi atau rubrik tanpa persetujuan pengguna. Master saat ini draf telaah, bukan format resmi dan belum untuk produksi.

## A. Batas proyek
1. Buat branch/folder pengembangan baru. Jangan ubah, hapus, migrasikan, atau deploy aplikasi produksi/data lama.
2. Baca README.md, schema.sql, master.json, db_reference.py, test_schema.py dan HASIL_UJI.txt. Audit kebutuhan dan laporkan rancangan sebelum mengubah file existing; jangan mengklaim fungsi yang belum diuji.
3. Desain desktop Electron (rekomendasi awal), renderer SPA terbundel, main process backend lokal SQLite, preload bridge terketik dengan validasi. Tidak ada akses Node di renderer, SQL mentah dari UI, atau bridge ke halaman remote. Pilih driver SQLite sesuai runtime Windows/macOS; kunci versi dependensi. Terapkan contextIsolation/sandbox, CSP, validasi sender IPC, jalur file dan akun server aktif.
4. Buat DB fisik per akun otomatis di folder privat OS (Windows LocalAppData, macOS Application Support), struktur Data/simanja.db, Bukti, Backup, Laporan, Log. Bukan localStorage, IndexedDB, OPFS, SQLite WASM di browser, upload DB ke VPS, atau dialog file setiap login. Izin folder satu kali jika pindah drive. Jangan buat DB kosong bila pembukaan DB existing gagal.
5. VPS hanya autentikasi, akun, aktivasi/lisensi, sesi dan versi; project ini belum mengimplementasikan endpoint VPS. Jangan menggunakan kredensial lama, mengirim data supervisi atau lampiran, atau menambahkan sinkronisasi. Sesi offline terverifikasi, masa berlaku ditetapkan bersama pemilik.

## B. Fungsi database dan aturan wajib
- Gunakan schema.sql sebagai migrasi awal DB baru saja. Foreign key aktif per koneksi, WAL di disk lokal, synchronous FULL, transaksi atomik, busy timeout, audit dan account check. Terapkan migrasi berversi dengan backup/staging dan uji rollback.
- Master JSON berversi, validasi 24 butir/ID, rujukan regulasi, hash dan template. Master draf hanya untuk simulasi. Kunjungan mengunci versi; semua 24 respons dibuat BT, scope parsial beralasan.
- Simpan draf otomatis, revision check; status jujur Menyimpan/Tersimpan/Gagal. Tampilkan kolom "Bukti, temuan atau alasan" dengan saran otomatis setelah bukti/skor diisi, dropdown sesuai skor, catatan manual dan tombol konfirmasi. Perubahan bukti/skor/narasi atau lampiran membatalkan konfirmasi. Jangan membuat fakta, bukti, tanda tangan atau hasil fiktif. BB/TR wajib alasan, skor 3 wajib bukti perubahan dan hasil.
- Capaian dan cakupan memakai view visit_metrics, hanya skor numerik terkonfirmasi; BT/BB tidak bernilai nol; TR beralasan terkonfirmasi dikecualikan dari penyebut cakupan. Lingkup parsial tampak jelas; pembagi nol -> "belum dapat dihitung".
- Lampiran fisik lokal menggunakan UUID/path relatif aman, validasi jenis/ukuran/hash. Simpan atomik dengan metadata dan pemulihan file yatim; bukti final tidak boleh dihapus. 
- Temuan terkait respons terkonfirmasi. RTL memuat tindakan, PIC, target, tenggat, progres dan verifikasi hasil; hanya ditutup bila hasil verifikasi terbaru tercapai. Finalisasi eksplisit, snapshot master/profil/metrik/temuan/RTL saat final dalam transaksi, immutable; koreksi melalui kunjungan terkait baru.
- Backup .simanja terenkripsi AES-256-GCM, SQLite Online Backup API, lock mutasi file, manifest & hash, passphrase KDF yang teruji, nonce unik; backup otomatis saat aplikasi aktif dan manual. Restore staging: autentikasi, validasi akun, kompatibilitas versi, integritas DB dan lampiran, blocked traversal, backup lama, swap dan rollback. Tidak ada plaintext backup user-facing. Frekuensi retensi dan keychain dikonfirmasi bersama pemilik.

## C. Keluaran yang harus dilaporkan
1. Diagram arsitektur dan struktur project/kontrak IPC/SQLite.
2. Modul database lokal teruji, migrasi, validasi master dan operasi referensi; pisahkan UI untuk tahap berikutnya.
3. Hasil pengujian 32 kasus referensi plus tes integrasi target Windows/macOS, disk penuh/izin, restart, konflik revisi, data akun terpisah, backup rusak/passphrase salah, recovery, update master, snapshot final dan audit trafik.
4. Daftar pekerjaan selesai dan belum selesai, catatan keamanan, cara menjalankan, usulan tahap berikutnya. Jangan menyebut siap produksi sebelum uji dan validasi regulasi.

Hentikan setelah fondasi database/SRS teknis siap ditelaah pemilik. Jangan melakukan perubahan produksi atau deployment tanpa persetujuan.
