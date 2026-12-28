# Audit Referensi SI-MANJA 2027 untuk Stage 1

**Tanggal audit:** 28 Desember 2026  
**Cakupan:** audit paket referensi Tahap 3 sebagai masukan fondasi Stage 1 Electron + SQLite; **bukan** implementasi seluruh fitur Tahap 3 dan bukan persetujuan produksi.

## 1. Bahan yang diperiksa

Seluruh berkas di `/tmp/simanja-pkg/extracted` telah dibaca:

- `README.md`, `schema.sql`, `master.json`, `db_reference.py`, `test_schema.py`, `HASIL_UJI.txt`, dan `PROMPT_OPENCLAW.md`.
- `Prompt_OpenClaw_SI-MANJA_2027_Tahap3.docx` dibuka sebagai ZIP dan XML Word (`word/document.xml`, header/footer, serta anggota XML lain yang memuat teks). Isi pokok DOCX konsisten dengan `PROMPT_OPENCLAW.md`: Electron local-first, DB per akun, bridge IPC sempit, master masih draf, dan penghentian pekerjaan setelah fondasi/SRS siap ditelaah.

Inventaris referensi: skema v1 berisi **25 tabel, 1 view, 45 trigger, dan 7 indeks**. Master memuat **8 tema, 24 indikator SM01–SM24, dan 20 sumber rujukan**. Semua indikator memiliki rubrik 0–3 dan template catatan yang mencakup setiap skor 0–3. Status master adalah `DRAFT_SUBSTANTIVE_REVIEW_NOT_RELEASED`; materinya tidak boleh diperlakukan sebagai instrumen resmi.

## 2. Hasil aktual pengujian

Perintah dijalankan dari direktori referensi:

```text
python3 test_schema.py
```

Hasil aktual pada host audit:

```text
TOTAL: 32/32 uji lulus; SQLite 3.45.1.
```

`PRAGMA foreign_key_check` bersih dan snapshot SQLite hasil Online Backup API dapat dibuka kembali di staging. Catatan: `HASIL_UJI.txt` merekam 32/32 pada SQLite **3.55.0**, sedangkan audit ulang ini memakai SQLite **3.45.1**. Kelulusan harness ini membuktikan perilaku referensi terbatas, bukan kompatibilitas driver native Electron, installer Windows/macOS, enkripsi backup, atau kesiapan produksi.

### Tepat 32 skenario yang dijalankan

1. DB fisik dibuat otomatis dan 24 indikator diimpor.
2. Berkas DB lama tidak ditimpa.
3. Foreign key menolak madrasah palsu.
4. BT tidak dihitung sebagai nol; scope terpilih berjumlah empat.
5. Skor 4 ditolak.
6. BB tidak boleh membawa skor 0.
7. Skor tanpa bukti dan catatan tidak dapat dikonfirmasi.
8. Opsi dropdown catatan yang tidak cocok dengan skor ditolak.
9. Kombinasi 1, 2, 3, BB menghasilkan capaian 66,7% dan cakupan 75%.
10. Perubahan bukti mereset konfirmasi.
11. Revisi kedaluwarsa ditolak.
12. SQL langsung tidak dapat mempertahankan konfirmasi saat bukti berubah.
13. Master draf tidak dapat menghasilkan laporan produksi.
14. BB membutuhkan pengakuan cakupan parsial saat finalisasi.
15. Snapshot dari finalisasi gagal ikut di-rollback.
16. RTL tidak dapat ditutup tanpa verifikasi.
17. Jika verifikasi terbaru `BELUM`, RTL tetap terbuka.
18. RTL dapat ditutup setelah hasil terbaru terverifikasi `TERCAPAI`.
19. Snapshot laporan final tidak dapat diubah.
20. Respons kunjungan final tidak dapat diedit.
21. Master berversi tidak dapat diubah.
22. Versi master baru tidak mengubah snapshot lama.
23. TR tanpa alasan tidak dapat dikonfirmasi.
24. TR beralasan dikeluarkan dari penyebut; BT tetap masuk cakupan.
25. Skor 3 tanpa bukti perubahan dan hasil ditolak.
26. Indikator di luar scope tidak dapat diisi.
27. Data tetap utuh setelah DB ditutup dan dibuka ulang.
28. Master yang sudah dipakai tidak dapat ditambah indikator.
29. Path bukti dengan traversal ditolak.
30. Profil ditolak bila identitas akun tidak cocok.
31. Snapshot SQLite konsisten dan dapat dibuka di staging.
32. Relasi database bersih menurut `foreign_key_check`.

## 3. Kontrak dan constraint yang harus dipertahankan di Stage 1

### Arsitektur dan isolasi

- Renderer hanya memuat aset lokal terbundel: `nodeIntegration: false`, `contextIsolation: true`, sandbox aktif, CSP ketat, navigasi/pop-up tak dipercaya ditolak.
- SQLite dan filesystem hanya dimiliki main process. Preload mengekspos metode terketik satu-per-operasi; jangan menerima SQL mentah, path mentah, atau `account_id` pilihan renderer. Main wajib memvalidasi sender, bentuk argumen, akun aktif, dan otorisasi operasi.
- Satu pemilik/antrean transaksi per profil, lock antaraplikasi, `busy_timeout`, dan status simpan yang jujur. Tidak boleh menampilkan “Tersimpan” sebelum commit berhasil.
- DB substansi tidak dikirim ke VPS. Tahap ini tidak menambahkan sinkronisasi, endpoint produksi, deployment, atau akses admin ke isi supervisi.

### Penyimpanan dan pembukaan profil

- Satu folder privat per ID akun server stabil, dengan account-key turunan hash, bukan username/path dari UI. Struktur: `Data/simanja.db`, `Bukti`, `Backup`, `Laporan`, `Log`.
- DB baru dibuat secara eksklusif hanya saat benar-benar belum ada. DB existing yang gagal dibuka **tidak boleh** diganti DB kosong. Setiap pembukaan memeriksa `db_meta.account_id`, `user_version`, integritas/kompatibilitas, serta menangani pemulihan secara eksplisit.
- Per koneksi aktifkan `foreign_keys=ON`, `busy_timeout=5000`, `synchronous=FULL`; WAL hanya pada disk lokal. Jangan menyentuh atau menghapus `-wal`/`-shm` secara manual.
- Gunakan schema sebagai migrasi awal **DB baru saja**. Migrasi selanjutnya harus berversi, melalui backup/staging, atomik, dan punya jalur rollback.

### Domain dan konsistensi data

- Master append-only, tersimpan utuh dan ter-hash; versi yang sudah dipakai tidak berubah. Validasi 8 tema/24 indikator, ID SM01–SM24, ordinal/tema, rujukan, rubrik, opsi bukti/catatan, dan kecocokan template skor.
- Kunjungan mengunci versi master dan membuat seluruh 24 respons sebagai BT dalam satu transaksi; `in_scope` membedakan scope, dan scope parsial wajib alasan.
- Skor NUM hanya integer 0–3. BT/BB/TR tidak memiliki skor. BB/TR wajib alasan saat konfirmasi. NUM terkonfirmasi wajib metode bukti, referensi bukti, dan catatan; skor 3 juga wajib bukti perubahan serta hasil teramati.
- Save draft harus memakai optimistic concurrency (`expectedRevision`), menaikkan revisi tepat satu, mengaudit commit, dan mereset konfirmasi. Perubahan lampiran juga harus mendahului dengan reset konfirmasi.
- Temuan hanya boleh menempel pada respons NUM dalam scope yang sudah dikonfirmasi. Perubahan yang membatalkan assessment harus memaksa kaji ulang temuan; jangan menghapus histori RTL secara diam-diam.
- RTL baru harus terbuka. Penutupan hanya jika verifikasi **terbaru** terkonfirmasi dan `TERCAPAI`; RTL yang telah ditutup immutable.
- Finalisasi terpisah dari autosave, atomik bersama snapshot, dan hanya produksi bila master `VALIDATED`. Snapshot final, master, file metadata, audit, dan verifikasi bersifat append-only/immutable sesuai trigger. Koreksi final dilakukan lewat kunjungan baru bertaut `correction_of`.

### Metrik

- Capaian: `100 × jumlah skor NUM terkonfirmasi / (3 × jumlah NUM terkonfirmasi)`.
- Cakupan: `100 × jumlah NUM terkonfirmasi / jumlah indikator applicable dalam scope`.
- TR terkonfirmasi dengan alasan keluar dari penyebut applicable; BT dan BB tetap masuk. Penyebut nol menghasilkan `NULL`/“belum dapat dihitung”. Scope parsial harus selalu terlihat.

## 4. Pitfall implementasi dan celah yang tidak boleh disalahartikan

1. **Harness bukan backend produksi.** `db_reference.py` tidak mencakup otorisasi Electron, validasi sender IPC, manajemen window, antrean autosave, lifecycle/crash recovery, logging aman, installer, keychain, atau mapping error aman.
2. **Tes bukan 32 unit test terisolasi.** Ini satu skrip smoke-test berurutan dengan state bersama; satu kegagalan awal dapat menghentikan skenario berikutnya. Port ke test runner Stage 1 dan tambahkan test independen serta rollback assertions.
3. **Driver Electron belum dipilih/diuji.** Hasil Python SQLite 3.45.1 tidak membuktikan ABI/native rebuild, Electron packaging, WAL, JSON1, atau perilaku locking pada Windows/macOS. Kunci Electron, Node, driver, dan SQLite runtime lalu uji matriks OS nyata.
4. **Inisialisasi referensi dapat meninggalkan file kosong.** `initialize_new()` melakukan `touch()` sebelum schema/import dan tidak membersihkan/quarantine file bila proses gagal. Implementasi harus membangun di staging privat, fsync bila relevan, lalu rename atomik; kegagalan tidak boleh tampak sebagai profil valid.
5. **PRAGMA tidak lengkap di setiap koneksi.** `connect()` mengaktifkan FK/busy/synchronous tetapi tidak memastikan `journal_mode=WAL`; jangan mengandalkan PRAGMA pada migration script saja. Verifikasi nilai aktual saat open.
6. **Validasi tanggal di SQL hanya leksikal.** `end_date >= begin_date` tidak membuktikan tanggal kalender valid. Validasi ISO date nyata dan zona Asia/Jakarta di service; audit timestamp tetap UTC ISO 8601.
7. **Schema tidak memaksa format UUID/ID dan semua trim/domain semantik.** Service harus memvalidasi UUID, NSM/NPSN sebagai teks (termasuk nol awal), enum, panjang, nilai kosong→NULL, referensi silang school/period, dan batas ukuran input.
8. **Validator master referensi masih parsial.** Ia belum membuktikan pemetaan tiga indikator per tema, konsistensi `theme_id` dengan daftar tema, ordinal unik 1–24, bentuk/hash/schema JSON lengkap, duplikasi source, atau seluruh field wajib. Jangan sekadar menyalin `validate_master()`.
9. **Urutan “verifikasi terbaru” memakai teks tanggal lalu `rowid`.** Service harus memvalidasi tanggal nyata dan menetapkan tie-break deterministik; hindari menerima tanggal bebas yang dapat mengubah hasil penutupan RTL.
10. **Keamanan path belum selesai hanya dengan CHECK SQL.** CHECK menolak contoh `..`, backslash, dan kolon, tetapi tidak menangani canonicalization OS, symlink, junction, hard link, race/TOCTOU, MIME palsu, file terlalu besar, atau root escape. Renderer tidak boleh memasok destination path.
11. **Operasi file dan DB tidak atomik bersama secara alami.** Gunakan staging pada volume sama, validasi/type/size/hash, sync+rename, lalu transaksi metadata/link; desain rekonsiliasi yatim saat startup. File yang dirujuk snapshot final tidak boleh dihapus.
12. **Backup referensi hanya plaintext staging SQLite.** Ia bukan format `.simanja`: tidak ada AES-256-GCM, KDF, manifest/lampiran, keychain, salah passphrase, quarantine/swap restore, atau crash rollback. Jangan memberi label “backup pengguna” pada fungsi ini.
13. **DB aktif belum terenkripsi.** ACL privat dan enkripsi disk OS adalah baseline; backup produksi wajib terenkripsi. Jangan mengklaim SQLCipher tanpa keputusan dan pengujian terpisah.
14. **Audit lokal bukan anti-tamper.** Pengguna yang menguasai file DB dapat memodifikasi data di luar aplikasi. Jangan menjanjikan nonrepudiation/forensik yang tidak tersedia.
15. **Master draf hanya simulasi.** Hukum, rubrik, JF, SPMI, dan juknis BOS 2027 masih perlu validasi. Stage 1 boleh membawa seed referensi untuk test/dev, tetapi harus memblokir keluaran resmi dan memberi label simulasi.

## 5. Batas rekomendasi Stage 1

Stage 1 sebaiknya berhenti pada fondasi yang dapat diaudit:

- shell Electron aman dan SPA lokal minimal;
- kontrak IPC terketik/tervalidasi tanpa SQL/path mentah;
- resolusi direktori profil privat dan verifikasi account mismatch;
- lifecycle DB baru vs existing, migrasi v1 staging, connection PRAGMA, single-owner queue/lock;
- import dan validasi master draf yang lebih ketat;
- port 32 skenario referensi ke test suite serta smoke test restart/integritas;
- dokumentasi threat boundary, error taxonomy (`VALIDATION`, `REVISION_CONFLICT`, `DISK_FULL`, `PERMISSION`, `DB_BUSY`, `ACCOUNT_MISMATCH`), dan daftar fitur yang belum ada.

**Di luar otorisasi Stage 1:** UI lengkap delapan menu, implementasi seluruh workflow supervisi/RTL/laporan, backend VPS/login/lisensi nyata, attachment manager produksi, backup terenkripsi dan restore penuh, installer/rilis, migrasi data lama, deployment domain, atau klaim siap produksi. Fitur-fitur itu tetap backlog tahap lanjutan dan memerlukan persetujuan serta pengujian tersendiri.
