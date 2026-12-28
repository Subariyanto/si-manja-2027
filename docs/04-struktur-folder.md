# SI-MANJA 2027 — Tahap 0: Rancangan Struktur Folder

Tanggal: 28 Desember 2026 · Status: kerangka kosong (belum ada kode fitur)

```text
si-manja-2027/
├── package.json                # root: scripts dev/build/test/package
├── electron.vite.config.ts     # konfigurasi main/preload/renderer
├── tsconfig*.json
├── .gitignore
├── README.md
├── LICENSE / NOTICE
├── docs/                       # dokumen tahap 0–N (analisis, arsitektur, rencana)
│   ├── 01-analisis-kebutuhan.md
│   ├── 02-environment-check.md
│   ├── 03-rekomendasi-teknologi.md
│   ├── 04-struktur-folder.md
│   ├── 05-arsitektur-aplikasi.md
│   └── 06-rencana-tahap.md
├── build/                      # resource build: ikon .ico/.icns, installer script
├── resources/
│   ├── icons/                  # ikon aplikasi 512/256/64/32/16
│   └── templates/              # template laporan (opsional, HTML/docx)
├── src/
│   ├── main/                   # Electron main process
│   │   ├── index.ts            # bootstrap app, window, menu, lifecycle
│   │   ├── window.ts           # BrowserWindow + CSP
│   │   ├── db/
│   │   │   ├── connection.ts   # buka SQLite, WAL, PRAGMA, path
│   │   │   ├── migrate.ts      # runner migrasi berversi
│   │   │   ├── migrations/     # 001_init.sql, 002_....sql
│   │   │   └── repositories/   # query per entitas (madrasah, program, supervisi, ...)
│   │   ├── services/           # logika bisnis: supervisi, pemetaan, RTL, laporan, lisensi
│   │   ├── ipc/                # handler IPC per domain, validasi zod
│   │   ├── security/           # CSP, allowlist IPC, safeStorage
│   │   └── backup/             # backup/restore database (.db, .simanja)
│   ├── preload/
│   │   └── index.ts            # contextBridge API sempit: window.simanja.*
│   ├── renderer/               # React 19 + Vite
│   │   ├── index.html
│   │   └── src/
│   │       ├── main.tsx
│   │       ├── app/            # App shell, router, provider (tanpa localStorage/IndexedDB)
│   │       ├── pages/          # 8 halaman menu utama
│   │       ├── components/     # komponen UI (Button, Card, Table, Modal, ...)
│   │       ├── features/       # komponen & logika per domain fitur
│   │       ├── hooks/          # hooks IPC & state
│   │       ├── lib/            # format angka/tanggal, helper
│   │       └── styles/         # Tailwind + token warna zamrud/putih/emas
│   └── shared/                 # tipe, skema zod, konstanta nama channel IPC
├── tests/
│   ├── unit/                   # Vitest: domain, service, repositori
│   └── e2e/                    # Playwright Electron: alur UI
└── .github/workflows/          # CI: test + build win/mac/linux (tahap akhir)
```

## Catatan Struktur

- **Tidak ada** penyimpanan localStorage/IndexedDB di renderer. Semua preferensi UI masuk tabel
  `pengaturan` SQLite lewat IPC.
- Setiap menu utama di `pages/` memiliki subfolder fitur sendiri di `features/`.
- `shared/` adalah satu-satunya kode yang boleh diimpor oleh main, preload, dan renderer.
- `docs/` menyimpan keputusan arsitektur (ADR ringkas) agar pembangunan bertahap tidak menyimpang.
- Folder `build/` dan `resources/icons/` menyiapkan paket Windows & macOS.
