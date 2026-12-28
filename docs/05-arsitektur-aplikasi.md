# SI-MANJA 2027 — Tahap 0: Rancangan Arsitektur Aplikasi

Tanggal: 28 Desember 2026 · Status: rancangan, belum diimplementasikan

## 1. Prinsip

1. **Local-first**: SQLite di disk pengguna adalah sumber kebenaran tunggal.
2. **Main process sebagai pemilik data**: hanya main yang membuka file `.db`. Renderer tidak punya
   akses FS/DB.
3. **Kontrak eksplisit**: setiap kemampuan didefinisikan di `shared/` (tipe + skema zod + nama
   channel), lalu diimplementasikan di main dan dipakai via preload.
4. **VPS tidak menyimpan data supervisi**: hanya identitas akun, status lisensi, log aktivasi.
5. **Audit-able**: setiap penilaian menyimpan instrumen + versi, siapa, kapan, bukti, metode.

## 2. Diagram Lapisan

```text
┌──────────────────────────────────────────────────────────────┐
│ RENDERER (React 19 + Vite 8 + Tailwind 4)                    │
│  pages/ (8 menu) · features/ · components/ · hooks/          │
│  tidak ada localStorage/IndexedDB untuk data supervisi       │
└───────────────────────────┬──────────────────────────────────┘
                            │ window.simanja.*  (contextBridge)
┌───────────────────────────┴──────────────────────────────────┐
│ PRELOAD  (sandbox, contextIsolation)                         │
│  API sempit per domain: madrasah.list(), supervisi.save()... │
└───────────────────────────┬──────────────────────────────────┘
                            │ ipcRenderer.invoke (channel allowlist)
┌───────────────────────────┴──────────────────────────────────┐
│ MAIN PROCESS (Node 24 di Electron 45)                        │
│  ipc/ → zod validation → services/ → repositories/           │
│  security/ (CSP, allowlist)   backup/   report engine         │
└───────────────────────────┬──────────────────────────────────┘
                            │ better-sqlite3 (sinkron, transaksi)
┌───────────────────────────┴──────────────────────────────────┐
│ SQLite file  %APPDATA%\SI-MANJA 2027\simanja.db              │
│  ~/Library/Application Support/SI-MANJA 2027/simanja.db      │
│  WAL · foreign_keys=ON · migrasi berversi                    │
└──────────────────────────────────────────────────────────────┘

        ┌─────────────────── jaringan (opsional, minimal) ──────┐
        │ VPS: /auth  /activation  /license  /account           │
        │ TIDAK menerima data madrasah/supervisi/penilaian      │
        └───────────────────────────────────────────────────────┘
```

## 3. Alur Data Utama

**A. Aktivasi/lisensi (hanya identitas)**
1. Pengguna memasukkan kode aktivasi di Pengaturan → Akun & Lisensi.
2. Main process memanggil VPS (`/license/activate`) dengan kode + fingerprint perangkat.
3. VPS mengembalikan token lisensi + masa berlaku + fitur.
4. Token disimpan lewat `safeStorage` (keychain OS). Status lokal di tabel `lisensi`.
5. Offline: aplikasi tetap jalan; masa tenggang (mis. 30 hari) sebelum minta verifikasi ulang.

**B. Supervisi (100% lokal)**
1. Pilih Program Pengawasan → kunjungan.
2. Pilih instrumen sesuai jenjang (RA/MI/MTs/MA/MAK).
3. Isi skor 1–4 / N/A + bukti + temuan; status bukti "belum terkonfirmasi" sampai dicek.
4. Simpan sebagai draf (transaksi tunggal); narasi & rekomendasi dibuat dari skor.
5. Sahkan kunjungan → data terkunci (immutable) + tercatat di `audit_log`.

**C. Laporan**
1. Rekap dibaca dari SQLite.
2. PDF dibuat lokal (jsPDF) → simpan ke folder pilihan pengguna.
3. Excel dibuat lokal (exceljs).

**D. Backup**
- Backup = salin file `.db` (VACUUM INTO agar konsisten) + manifest JSON.
- Restore = validasi header SQLite + versi skema → ganti file dengan backup otomatis dulu.

## 4. Skema Data Awal (konsep, belum final)

Entitas inti: `pengawas`, `pengaturan`, `madrasah`, `madrasah_kontak`, `periode`, `instrumen`,
`instrumen_domain`, `instrumen_indikator`, `rubrik`, `program_pengawasan`, `program_item`,
`kunjungan`, `kunjungan_penilaian`, `kunjungan_bukti`, `rekomendasi`, `tindak_lanjut`,
`evaluasi`, `lampiran`, `audit_log`, `lisensi`, `sinkron_log`.

Aturan:
- Semua tabel punya `id` (TEXT UUID v7), `created_at`, `updated_at`, `deleted_at` (soft delete).
- `kunjungan.instrumen_versi` wajib diisi → histori tetap terbaca saat instrumen berubah.
- `tindak_lanjut.status = 'selesai_terverifikasi'` menolak simpan tanpa bukti verifikasi
  (ditegakkan di service, bukan hanya UI).
- Tidak ada kolom berisi data pribadi sensitif siswa; bila perlu, gunakan inisial/anonim.

## 5. Keamanan

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`.
- CSP ketat: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:`.
- Navigasi eksternal diblokir; `will-navigate` & `setWindowOpenHandler` ditolak kecuali allowlist.
- Semua payload IPC divalidasi zod; error tidak membocorkan path internal ke renderer.
- Log tidak memuat isi data supervisi.
- Enkripsi DB (SQLCipher) = keputusan terpisah (fase lanjut), karena menambah kompleksitas
  build native dan migrasi file lama.

## 6. Strategi Uji

| Jenis | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | service domain: skor, kategori, narasi, RTL, migrasi |
| Integrasi DB | Vitest + SQLite sementara | repository, transaksi, constraint |
| E2E | Playwright (Electron) di Xvfb | alur: buat madrasah → program → supervisi → RTL → laporan |
| Build smoke | electron-builder `--dir` | aplikasi terpaket bisa dibuka |

## 7. Kesiapan Multiplatform

- Tidak ada path hardcode; gunakan `app.getPath('userData')`.
- Native module `better-sqlite3` menyediakan prebuilt `win32-x64`, `darwin-x64`, `darwin-arm64`,
  `linux-x64` → cukup `electron-builder install-app-deps`.
- Electron-builder target: `nsis` (x64), `dmg` + `zip` (arm64 & x64), `AppImage` untuk uji lokal.
- CI GitHub Actions memisahkan job per OS agar tidak butuh cross-compile.
