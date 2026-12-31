# Tahap 6 — Hasil integritas RTL (Tindak Lanjut dan Evaluasi)

Status: **terverifikasi lokal (Stage 6A + 6B)**. Tag `stage6-verified` dibuat hanya setelah seluruh pengujian di bawah lulus.

## Batas tahap
Hanya SIMULASI lokal. Tidak ada push, deploy, data nyata, atau pekerjaan Tahap 7. Aplikasi lama dan seluruh berkas legacy tidak diubah. Master `SI-MANJA-2027-T2-v0.1` tetap DRAF; bukan instrumen resmi.

## Ruang lingkup implementasi
- **RTL dari temuan FINAL**: sumber hanya kunjungan FINAL; snapshot sumber kanonik ber-SHA-256 tersimpan immutable; satu temuan boleh punya beberapa RTL dengan konfirmasi duplikat eksplisit; disposisi (`DEFERRED`/`NO_ACTION`) wajib alasan dan tidak dihitung keberhasilan.
- **Target & verifikasi**: target NUMERIC (MIN/MAX/EXACT/RANGE) dan QUALITATIVE; definisi, satuan, sumber, kesebandingan, kriteria dan tenggat disepakati saat dibuat; revisi target berbasis append-only revision.
- **Progres append-only**: koreksi merujuk catatan lama + alasan; bukti lampiran native PNG/JPG/PDF/TXT maks 10 MB lewat chooser main; jalur relatif per akun, tolak symlink/traversal/executable.
- **Verifikasi terpisah dari penutupan**: `BELUM`/`TERCAPAI`/`BELUM_TERUKUR` dipilih eksplisit; verifikasi `TERCAPAI` tidak menutup otomatis. Penutupan butuh status `REVIEW` + verifikasi terakhir `verified=1` + `TERCAPAI` dan konfirmasi UI terpisah; snapshot penutupan immutable.
- **Evaluasi**: penyebut administratif = seluruh RTL dalam cakupan; `validClosedCount`/`closureDenominator` dengan persentase; legacy v3 dihitung di penyebut tapi tidak di pembilang valid; temuan tanpa tindakan dan lewat tenggat terpisah; snapshot evaluasi lokal via revisi domain.
- **Ekspor**: rekap PDF/XLSX lokal via chooser native (belum terenkripsi), pembatalan chooser jujur, tanpa klaim tersimpan bila dibatalkan.
- **Migrasi v4 non-destruktif**: `rtl_origins`, `rtl_targets`, `rtl_progress`, `rtl_verification`, `rtl_dispositions`, `rtl_links`, `rtl_closures`, `rtl_evaluation_snapshots`, `rtl_cycle_candidates`, `rtl_legacy_v3`, `rtl_revision_events`, `rtl_closure_authorizations` + berkas lampiran; profil v3 naik ke v4 dengan hash v1–v3 diverifikasi ulang.

## Enam temuan review Stage 6A — diperbaiki dan diuji
Reproduksi awal pada database simulasi: **6/6 reproduced** (`artifacts/verification-stage6a/repro-before.json`). Regresi setelah perbaikan: **7/7 lulus** (`artifacts/verification-stage6b/final/command-17.log`).

1. **Bukti penutupan palsu lewat SQL**: otorisasi penutupan hanya dari layanan tepercaya (`withRTLClosureAuthorization` → fungsi JS `rtl_closure_authorized`); trigger SQL memvalidasi semantik (batas numerik target, field penilaian wajib termasuk `unit`, tanggal Asia/Jakarta, kronologi) dan keutuhan snapshot. Koneksi SQL mentah tidak dapat memberi otorisasi.
2. **Progres/koreksi baru membatalkan verifikasi lama**: `assessment_json.progressSequence` = urutan progres maksimum; progres atau koreksi baru (termasuk tanggal sama) membuat verifikasi lama tidak layak menutup; wajib verifikasi baru.
3. **RTL legacy v3**: tetap terbaca setelah migrasi v4 sebagai hanya-baca; `origin/target/closure=null`, `provenanceStatus=LEGACY_V3_UNVERIFIED`, tidak masuk pembilang valid, tidak bisa diubah via API maupun SQL mentah; marker tidak dapat dihapus.
4. **Kesebandingan target**: nilai `comparability` (setelah normalisasi NFC/trim/whitespace) harus setara persis antara target dan verifikasi; hanya yang setara dapat `TERCAPAI`.
5. **Revisi evaluasi**: ledger `rtl_revision_events` + trigger untuk 17 tabel kontributor; mutasi via SQL mentah pun menaikkan revisi; ekspor dengan revisi usang ditolak.
6. **INSERT OR REPLACE**: trigger `BEFORE INSERT` menolak penggantian identitas pada seluruh tabel riwayat meski `recursive_triggers=OFF`; `configureRTLAuthorization` menyalakan `recursive_triggers=ON`.

Catatan migrasi: hash v4 sengaja berubah setelah penguatan; database v4 lama dengan hash sebelum penguatan ditolak saat buka (fail-closed, tanpa perbaikan otomatis).

## Tahap 6B — UI Electron dan regresi penuh
- **UI Electron 14/14 lulus, 17 screenshot, 0 renderer error** (`artifacts/verification-stage6/rtl-ui.json` + `stage6-ui-*.png`). Penyebab kegagalan sebelumnya: locator `getByLabel(name,{exact:true})` pada `<label>Madrasah<select>` tidak cocok karena nama aksesibel memuat teks `<option>`; diperbaiki menjadi regex berjangkar `^nama`, konsisten dengan runner supervisi. Tidak ada assertion aplikasi yang dilonggarkan.
- Cakupan UI nyata: daftar kosong tanpa angka fiktif; form sumber SM02 (saran teranotasi, PIC/target/tenggat manual, konfirmasi eksplisit); transisi status + progres append-only; verifikasi `BELUM` menolak penutupan; `TERCAPAI` tidak menutup otomatis; penutupan terpisah menyimpan snapshot; sampel RA kualitatif tanpa target numerik karangan; evaluasi 3/5 = 60% dengan penyebut administratif; ekspor PDF/XLSX native + pembatalan chooser; revisi usang tanpa klaim sukses dan input lokal tidak hilang; pending IPC tanpa sukses prematur; lampiran bukti native; navigasi/tutup native dengan isian kotor ditolak; ≥7 screenshot; integritas FK.

## Regresi berurutan Tahap 1–6
`artifacts/verification-stage6b/final/commands.json` — **18 perintah, semua exit 0**:

- typecheck; build; reference **32/32**; integrasi Electron **15/15**; madrasah **15/15**; pemetaan **17/17**; histori **18/18**; perencanaan **12**; perencanaan-safety **10/10**; supervisi **8**; supervisi-safety **22/22**; supervisi-ui **11**; RTL **13/13**; RTL safety **12/12**; bukti RTL **6/6**; RTL UI **14/14**; regresi 6A **7/7**; `npm audit --omit=dev` exit 0.

## Integritas dan perlindungan aplikasi lama
`artifacts/verification-stage6b/final/integrity.json`:
- 172 berkas legacy identik byte-per-byte; `legacyChanged: []`.
- `master.json` dan `schema.sql` referensi byte-identik dengan `stage5-verified`; master SHA-256 `a83cebc5e34a8a6737900618554e9009823293c9d365d3d662176a0530d55b13`.
- Tidak ada `localStorage`/`sessionStorage`/`indexedDB` pada source maupun bundle renderer.
- Tag `stage1-verified`…`stage5-verified` tidak bergeser (`tagsUnchanged: true`).
- Artefak tracked historis yang tertimpa regresi dikembalikan byte-identik; salinan disimpan di `final/regression/`.

## Riwayat pengujian
- UI RTL gagal pada percobaan awal karena locator label (bukan cacat aplikasi); perbaikan test dicatat sebagai commit tersendiri `4b67162`.
- Satu percobaan awal `run-final6b.py` berhenti pada assertion format tag (tag object dianotasi sehingga perlu `rev-parse <tag>` bukan `^{commit}`); run diulang dari awal setelah perbaikan skrip. Tidak ada perintah yang dilewati.

## Batasan yang masih berlaku
- Verifikasi Electron nyata di Linux headless; belum QA native Windows/macOS, installer, signing, crash/power-loss/multi-instance hardening.
- Database/lampiran belum terenkripsi; backup/restore terenkripsi belum tersedia; PDF/XLSX belum terenkripsi. Jangan gunakan data sensitif/produksi.
- Tidak ada upload, telemetry, remote code; VPS auth/aktivasi/lisensi belum ada.
- Bukan klaim siap produksi; Tahap 7 belum dimulai.
