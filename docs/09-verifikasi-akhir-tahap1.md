# Verifikasi akhir Tahap 1

## Penyebab peringatan Exec failed
Riwayat eksekusi awal menunjukkan kegagalan TypeScript berikut sebelum perbaikan:
- TS2571: hasil `db.pragma('foreign_key_check')` bertipe unknown; diperbaiki dengan assertion tipe array.
- TS2503: namespace global JSX tidak ditemukan pada React 19; tipe JSX disesuaikan.
- TS2882: impor CSS belum memiliki deklarasi; ditambahkan assets.d.ts.

Perintah berantai `typecheck && build` akan berhenti ketika typecheck gagal. Karena itu tool dapat menampilkan Exec failed meskipun percobaan berikutnya berhasil. Teks ringkas “show > → run typecheck → run build (agent)” sendiri tidak menyertakan ID/perintah lengkap; tidak dapat dipastikan bahwa ringkasan itu tepat menunjuk percobaan tersebut. Bukti yang tersedia adalah error awal dan seluruh rerun akhir berhasil. Tidak ditemukan error typecheck/build aktif saat verifikasi ini.

## Audit package.json
- `main`: out/main/index.js sesuai output bundler.
- `dev`: build lalu membuka bundle lokal Electron; tidak memuat kode renderer remote.
- `typecheck`: tsc --noEmit, cakupan src + electron.vite.config.ts.
- `build`: electron-vite build membangun main/preload/renderer.
- `test:reference`: Python harness asli paket.
- `test:integration`: Playwright Electron. Memerlukan display; pada Linux headless jalankan via xvfb-run.
- `test`: typecheck, build, reference, integration berantai; gagal salah satu menghasilkan exit nonzero.
- `package:dir`: packaging lokal saja, tidak dijalankan dalam verifikasi ini.
- Semua versi langsung exact dan cocok dengan package-lock; tidak ada script deploy/publish/VPS.

## Perbaikan pada verifikasi ini
Harness integrasi `rejectsStartup` sebelumnya terlalu permisif: kegagalan launch apa pun dapat dianggap berhasil menolak DB. Sekarang harness menjalankan proses Electron secara langsung, mewajibkan **exit 1** dan pesan **ACCOUNT_MISMATCH** atau **file is not a database** sesuai kasus. Tidak mengubah arsitektur aplikasi maupun fitur Tahap 2.
Ditambahkan runner `tests/verify-stage1.cjs` untuk pencatatan perintah, stdout/stderr, exit code; serta pemindaian storage sumber dan bundle.

## Hasil perintah aktual
Semua log di `artifacts/verification-stage1/`:
- `npm run typecheck` → exit 0; typecheck.log.
- `npm run build` → exit 0; build.log (main, preload, renderer).
- `npm run test:reference` → exit 0; 32/32, SQLite Python 3.45.1; reference.log.
- `xvfb-run -a npm run test:integration` → exit 0; 15/15; integration.log.
- `node tests/verify-storage.cjs` → exit 0; tanpa referensi localStorage/sessionStorage/IndexedDB pada sumber/bundle; storage-scan.log.
- Pemeriksaan versi package/lock → exit 0, seluruh versi langsung sama.
- Recheck SHA-256 172 file pada enam proyek lama (node_modules/.git dikecualikan) → exit 0, nol perubahan selama verifikasi; legacy-check.log.

Ringkasan machine-readable: commands.json. Runner keseluruhan `node tests/verify-stage1.cjs` exit 0.

## SQLite fisik dan isolasi
Uji Electron membuat DB baru otomatis di direktori sementara per akun, menyimpan nama profil melalui UI/IPC, menutup aplikasi, membersihkan cache dan membukanya kembali. Nama tersimpan tetap sama. Dua akun memiliki path dan isi profil terpisah. SQLite integrity_check/foreign_key_check, WAL, transaksi rollback dan hash migrasi lulus. DB salah akun/rusak ditolak dengan exit 1 tanpa penggantian kosong.
Data simulasi pengembangan normal dari Tahap 1 tetap di ~/.config/SI-MANJA/Profiles/<account-key>/Data/simanja.db; pengujian ini memakai direktori sementara, tidak mengubah data normal.

## Aplikasi lama dan batas bukti
Tidak ada command tulis yang menargetkan proyek lama. Baseline hash verifikasi ini dibuat sebelum rerun dan dibandingkan setelahnya; 172 file identik. Karena tidak ada baseline sebelum pekerjaan Tahap 1 awal, hash ini tidak membuktikan sejarah sebelum baseline tersebut. Riwayat operasi Tahap 1 yang tersedia menargetkan proyek baru, file uji /tmp dan environment host, bukan sumber aplikasi lama.

## Checkpoint lokal
Setelah seluruh pengujian lulus dibuat repositori Git khusus di folder si-manja-2027 dan tag annotated `stage1-verified`. Checkpoint hanya kode, konfigurasi, dokumen dan bukti uji; tidak memasukkan node_modules, build output, database atau backup data pengguna. Tidak membuat remote/push/deployment. Hash commit/tag diperiksa lewat git setelah commit.

## Kesimpulan dan batas
Fondasi Tahap 1 lulus verifikasi ulang pada Linux headless. Windows/macOS native, packaging/signing, backup terenkripsi/restore, enkripsi DB aktif, crash/disk-full/ACL masih belum teruji/diimplementasikan sebagaimana laporan sebelumnya. Data nyata belum diizinkan. Tahap 2 tidak dimulai; tunggu persetujuan pemilik.
