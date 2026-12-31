import React, { useEffect, useRef, useState } from 'react';
import './reports.css';

type Row = Record<string, any>;
type Kind = 'SUPERVISION' | 'RECAP' | 'PROGRAM' | 'RTL' | 'RHK';
type Options = { schools: Row[]; periods: Row[]; visits: Row[]; activities: Row[] };
type Report = { token: string; title: string; kind: Kind; label: string; generatedAt: string; filter: Row; identity: any; sections: { title: string; headers: any[]; rows: any[][] }[]; notes: any; sourceRefs: any; revision: any };
type ReportsAPI = { options: () => Promise<any>; preview: (payload: any) => Promise<Report>; exportFile: (payload: { token: string; format: 'PDF' | 'XLSX'; landscape: boolean; confirmed: true }) => Promise<any>; history: () => Promise<any>; openExport: (payload: { id: string; target: 'file' | 'folder' }) => Promise<any> };
const kinds: [Kind, string, string][] = [
  ['SUPERVISION', 'Hasil Supervisi', 'Laporan per kunjungan dari sumber supervisi. Periksa label FINAL atau DRAF pada pratinjau.'],
  ['RECAP', 'Rekapitulasi Supervisi', 'Rekap dalam cakupan terpilih. Madrasah, kunjungan dan versi koreksi memiliki hitungan berbeda.'],
  ['PROGRAM', 'Program dan Realisasi', 'Rencana program dan realisasi aktual ditampilkan terpisah; jadwal bukan bukti pelaksanaan.'],
  ['RTL', 'Tindak Lanjut dan Evaluasi', 'Tindakan, progres dan penyelesaian terverifikasi sesuai sumber; bukan persentase peningkatan mutu.'],
  ['RHK', 'Bahan Eviden RHK', 'Pilih kegiatan nyata secara eksplisit. Bukan penilaian kinerja resmi dan tidak terhubung otomatis ke e-RHK/MAGIS.'],
];
const emptyOptions: Options = { schools: [], periods: [], visits: [], activities: [] };
const initialFilters = { schoolId: '', periodId: '', visitId: '', year: '', quarter: '', dateFrom: '', dateTo: '', level: '', ownership: '', scope: '', state: '' };
type Filters = typeof initialFilters;
const errorText = (e: unknown) => e instanceof Error ? e.message : String(e);
const list = (value: any, key: string): Row[] => Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
const labels: Record<string, string> = { schoolId: 'ID madrasah', periodId: 'ID periode', visitId: 'ID kunjungan', year: 'Tahun kalender', quarter: 'Triwulan', dateFrom: 'Tanggal mulai', dateTo: 'Tanggal akhir', level: 'Jenjang', ownership: 'Status madrasah', scope: 'Lingkup supervisi', state: 'Status kunjungan', selectedActivityIds: 'ID kegiatan terpilih', rhkText: 'RHK / indikator / rencana aksi', name: 'Nama', supervisor: 'Pengawas', school: 'Madrasah', schoolName: 'Madrasah', supervisorName: 'Nama pengawas', nip: 'NIP', nsm: 'NSM', npsn: 'NPSN', period: 'Periode', academicYear: 'Tahun pelajaran', semester: 'Semester', revision: 'Revisi', id: 'ID', hash: 'Hash', snapshotId: 'ID snapshot', type: 'Jenis', title: 'Judul', label: 'Label', date: 'Tanggal', visitDate: 'Tanggal kunjungan', source: 'Sumber' };
// Values come directly from the shared report model: no client-side scoring or factual narrative.
function Value({ value }: { value: any }): React.ReactElement {
  if (value === null || value === undefined || value === '') return <span className="reports-muted">Tidak tersedia</span>;
  if (Array.isArray(value)) return value.length ? <ul className="reports-values">{value.map((v, i) => <li key={i}><Value value={v} /></li>)}</ul> : <span className="reports-muted">Belum ada data</span>;
  if (typeof value === 'object') return <dl className="reports-details">{Object.entries(value).filter(([key]) => key !== 'token').map(([key, v]) => <div key={key}><dt>{labels[key] ?? key}</dt><dd><Value value={v} /></dd></div>)}</dl>;
  return <span>{typeof value === 'boolean' ? (value ? 'Ya' : 'Tidak') : String(value)}</span>;
}
const periodLabel = (p: Row) => p.label ?? p.name ?? ([p.academicYear, p.semester ? `Semester ${p.semester}` : ''].filter(Boolean).join(' · ') || p.id);
const visitLabel = (v: Row) => v.label ?? [v.schoolName ?? v.school?.name, v.visitDate, v.state ?? v.status, v.id].filter(Boolean).join(' · ');
const activityLabel = (a: Row) => a.label ?? [a.date ?? a.activityDate ?? a.visitDate, a.schoolName, a.title ?? a.activityText ?? a.description ?? a.name, a.id].filter(Boolean).join(' · ');

export default function ReportsPage({ api: provided }: { api?: ReportsAPI } = {}) {
  const api: ReportsAPI | undefined = provided ?? (window.simanja as any).reports;
  const [kind, setKind] = useState<Kind>('SUPERVISION');
  const [options, setOptions] = useState<Options>(emptyOptions);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [selectedActivityIds, setSelectedActivityIds] = useState<string[]>([]);
  const [rhkText, setRhkText] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [stale, setStale] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState<Row[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [saved, setSaved] = useState<Row | null>(null);
  const mounted = useRef(true);
  const loadSequence = useRef(0);
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const currentKind = kinds.find(([id]) => id === kind)!;

  function requireApi(): ReportsAPI { if (!api) throw Error('Layanan laporan belum tersedia. Muat ulang aplikasi atau hubungi pengelola.'); return api; }
  async function loadHistory() {
    try { const result = await requireApi().history(); if (mounted.current) { setHistory(list(result, 'history')); setHistoryError(''); } }
    catch (e) { if (mounted.current) setHistoryError(`Riwayat belum dapat dimuat: ${errorText(e)}`); }
  }
  async function loadOptions() {
    const seq = ++loadSequence.current;
    setLoading(true); setOptionsError('');
    try {
      const result = await requireApi().options();
      if (mounted.current && seq === loadSequence.current) {
        setOptions({ schools: list(result?.schools, 'schools'), periods: list(result?.periods, 'periods'), visits: list(result?.visits, 'visits'), activities: list(result?.activities, 'activities') });
      }
    } catch (e) { if (mounted.current && seq === loadSequence.current) setOptionsError(errorText(e)); }
    finally { if (mounted.current && seq === loadSequence.current) setLoading(false); }
  }
  useEffect(() => { mounted.current = true; void loadOptions(); void loadHistory(); return () => { mounted.current = false; loadSequence.current++; }; }, [api]);
  useEffect(() => { if (report) previewHeading.current?.focus(); }, [report]);
  function invalidate() { setStale(true); setPrivacy(false); setSaved(null); setError(''); setNotice(''); }
  function changeFilter(key: keyof Filters, value: string) {
    invalidate();
    setFilters(previous => ({ ...previous, [key]: value, ...(['schoolId', 'periodId'].includes(key) ? { visitId: '' } : {}) }));
    setSelectedActivityIds([]);
  }
  function changeKind(next: Kind) { invalidate(); setKind(next); setReport(null); setFilters(initialFilters); setSelectedActivityIds([]); }
  const visits = options.visits.filter(v => (!filters.schoolId || v.schoolId === filters.schoolId) && (!filters.periodId || v.periodId === filters.periodId));
  const activities = options.activities.filter(a => {
    const date = String(a.date ?? a.activityDate ?? a.visitDate ?? '');
    const visit = options.visits.find(v => v.id === a.visitId);
    const school = options.schools.find(s => s.id === a.schoolId);
    return (!filters.schoolId || a.schoolId === filters.schoolId)
      && (!filters.periodId || (a.periodId ?? visit?.periodId) === filters.periodId)
      && (!filters.year || date.slice(0, 4) === filters.year)
      && (!filters.quarter || Math.ceil(Number(date.slice(5, 7)) / 3) === Number(filters.quarter))
      && (!filters.dateFrom || date >= filters.dateFrom)
      && (!filters.dateTo || date.slice(0, 10) <= filters.dateTo)
      && (!filters.level || school?.level === filters.level)
      && (!filters.ownership || school?.ownership === filters.ownership);
  });
  const validDates = !filters.dateFrom || !filters.dateTo || filters.dateFrom <= filters.dateTo;
  const canPreview = !busy && !loading && !optionsError && validDates && (!filters.quarter || !!filters.year) && (kind !== 'SUPERVISION' || !!filters.visitId) && (kind !== 'RHK' || (!!filters.year && !!rhkText.trim() && selectedActivityIds.length > 0));
  async function preview() {
    if (!canPreview) return;
    setBusy(true); setError(''); setNotice(''); setPrivacy(false); setSaved(null); setStale(true);
    const filter: Row = Object.fromEntries(Object.entries(filters).filter(([key, value]) => value !== '' && (key !== 'visitId' || kind === 'SUPERVISION')).map(([key, value]) => [key, key === 'year' || key === 'quarter' ? Number(value) : value]));
    if (kind === 'RHK') { filter.selectedActivityIds = selectedActivityIds; filter.rhkText = rhkText.trim(); }
    try {
      const result = await requireApi().preview({ kind, ...filter });
      if (!result?.token || !Array.isArray(result.sections)) throw Error('Model pratinjau tidak lengkap. Muat ulang pratinjau sebelum ekspor.');
      if (mounted.current) { setReport(result); setStale(false); setNotice('Pratinjau dimuat. Periksa sumber, filter dan isi sebelum menyimpan.'); }
    } catch (e) { if (mounted.current) setError(`Pratinjau gagal: ${errorText(e)}. Periksa data sumber lalu muat ulang pratinjau.`); }
    finally { if (mounted.current) setBusy(false); }
  }
  async function exportFile(format: 'PDF' | 'XLSX') {
    if (!report || stale || !privacy || busy) return;
    setBusy(true); setError(''); setNotice(''); setSaved(null);
    try {
      const result = await requireApi().exportFile({ token: report.token, format, landscape, confirmed: true });
      if (!mounted.current) return;
      if (result?.canceled || result?.cancelled) { setNotice('Penyimpanan dibatalkan. Tidak ada ekspor berhasil yang dinyatakan.'); return; }
      if (result?.saved !== true) throw Error('Layanan belum mengonfirmasi bahwa berkas berhasil disimpan.');
      setSaved(result); setNotice(`Berkas ${format} berhasil disimpan ke komputer. Berkas ini belum terenkripsi, bukan backup database.`);
      await loadHistory();
    } catch (e) { if (mounted.current) { setError(`Ekspor gagal: ${errorText(e)}. Jika data berubah atau pratinjau kedaluwarsa, tampilkan ulang pratinjau dan periksa isinya. Tidak ada keberhasilan yang dinyatakan.`); setStale(true); setPrivacy(false); } }
    finally { if (mounted.current) setBusy(false); }
  }
  async function openExport(id: string, target: 'file' | 'folder') {
    setBusy(true); setError('');
    try { const result = await requireApi().openExport({ id, target }); if (result === false || result?.opened === false) throw Error(result?.message ?? 'Sistem tidak dapat membuka berkas/folder.'); }
    catch (e) { if (mounted.current) setError(`Tidak dapat membuka ${target === 'file' ? 'berkas' : 'folder'}: ${errorText(e)}`); }
    finally { if (mounted.current) setBusy(false); }
  }
  function openButtons(record: Row) { return record.id ? <div className="reports-actions"><button type="button" className="quiet" disabled={busy} onClick={() => void openExport(record.id, 'file')}>Buka file</button><button type="button" className="quiet" disabled={busy} onClick={() => void openExport(record.id, 'folder')}>Buka folder</button></div> : null; }

  return <section className="reports-page" aria-label="Laporan dan rekapitulasi">
    <header className="reports-heading"><div><span className="reports-eyebrow">LAPORAN DAN REKAPITULASI</span><h2>Laporan Pengawasan</h2><p>Pilih laporan dan cakupan → tampilkan pratinjau → periksa isi → simpan PDF atau Excel ke komputer.</p></div><span className="reports-badge">SIMULASI</span></header>
    <nav className="reports-tabs" aria-label="Jenis laporan">{kinds.map(([id, title], i) => <button type="button" key={id} disabled={busy} aria-current={kind === id ? 'page' : undefined} onClick={() => changeKind(id)}><span>{i + 1}</span>{title}</button>)}</nav>
    {error && <div className="reports-notice error" role="alert">{error}</div>}
    {notice && <div className="reports-notice" role="status">{notice}</div>}
    <form className="reports-card reports-filter-card" onSubmit={e => { e.preventDefault(); void preview(); }}>
      <div className="reports-section-head"><div><h3>{currentKind[1]}</h3><p>{currentKind[2]}</p></div><button type="button" className="quiet" disabled={busy || loading} onClick={() => { invalidate(); void loadOptions(); }}>Muat ulang pilihan</button></div>
      {optionsError && <div className="reports-notice error" role="alert">Pilihan sumber gagal dimuat: {optionsError}. Gunakan Muat ulang pilihan; ekspor tidak tersedia.</div>}
      {loading && <p role="status">Memuat pilihan dari database lokal…</p>}
      <fieldset disabled={busy || loading || !!optionsError}>
        <legend className="reports-sr-only">Cakupan laporan</legend>
        <div className="reports-filters">
          <div><label htmlFor="reports-school">Madrasah</label><select id="reports-school" value={filters.schoolId} onChange={e => changeFilter('schoolId', e.target.value)}><option value="">Semua madrasah dalam cakupan</option>{options.schools.map(s => <option key={s.id} value={s.id}>{s.name ?? s.label ?? s.id}{s.archived ? ' (arsip)' : ''}</option>)}</select></div>
          <div><label htmlFor="reports-period">Tahun pelajaran / semester sumber</label><select id="reports-period" value={filters.periodId} onChange={e => changeFilter('periodId', e.target.value)}><option value="">Semua periode sumber</option>{options.periods.map(p => <option key={p.id} value={p.id}>{periodLabel(p)}</option>)}</select></div>
          {kind === 'SUPERVISION' && <div className="reports-wide"><label htmlFor="reports-visit">Kunjungan yang dilaporkan</label><select required id="reports-visit" value={filters.visitId} onChange={e => changeFilter('visitId', e.target.value)}><option value="">Pilih kunjungan</option>{visits.map(v => <option key={v.id} value={v.id}>{visitLabel(v)}</option>)}</select>{!visits.length && <p className="reports-hint">Belum ada data kunjungan pada cakupan ini. Catat kunjungan pada menu Supervisi; laporan final memerlukan snapshot final yang sah.</p>}</div>}
          <div><label htmlFor="reports-year">Tahun kalender {kind === 'RHK' ? '(wajib)' : '(opsional)'}</label><input id="reports-year" type="number" min="1900" max="2200" step="1" required={kind === 'RHK' || !!filters.quarter} value={filters.year} onChange={e => changeFilter('year', e.target.value)} placeholder="Contoh: 2027" /></div>
          <div><label htmlFor="reports-quarter">Triwulan (opsional; kosong untuk tahunan)</label><select id="reports-quarter" value={filters.quarter} onChange={e => changeFilter('quarter', e.target.value)}><option value="">Semua triwulan</option>{[1, 2, 3, 4].map((q, i) => <option key={q} value={q}>Triwulan {['I', 'II', 'III', 'IV'][i]}</option>)}</select></div>
          <div><label htmlFor="reports-from">Tanggal aktual mulai</label><input id="reports-from" type="date" max={filters.dateTo || undefined} value={filters.dateFrom} onChange={e => changeFilter('dateFrom', e.target.value)} /></div>
          <div><label htmlFor="reports-to">Tanggal aktual akhir</label><input id="reports-to" type="date" min={filters.dateFrom || undefined} value={filters.dateTo} onChange={e => changeFilter('dateTo', e.target.value)} /></div>
          {kind !== 'SUPERVISION' && <>
            <div><label htmlFor="reports-level">Jenjang</label><select id="reports-level" value={filters.level} onChange={e => changeFilter('level', e.target.value)}><option value="">Semua jenjang</option>{['RA', 'MI', 'MTs', 'MA', 'MAK'].map(v => <option key={v}>{v}</option>)}</select></div>
            <div><label htmlFor="reports-ownership">Status madrasah</label><select id="reports-ownership" value={filters.ownership} onChange={e => changeFilter('ownership', e.target.value)}><option value="">Semua status</option><option value="NEGERI">Negeri</option><option value="SWASTA">Swasta</option></select></div>
          </>}
          {kind === 'RECAP' && <>
            <div><label htmlFor="reports-scope">Lingkup supervisi</label><select id="reports-scope" value={filters.scope} onChange={e => changeFilter('scope', e.target.value)}><option value="">Semua lingkup</option><option value="FULL">Penuh</option><option value="SELECTED">Terpilih</option></select></div>
            <div><label htmlFor="reports-state">Status kunjungan</label><select id="reports-state" value={filters.state} onChange={e => changeFilter('state', e.target.value)}><option value="">Final dan draf (terpisah)</option><option value="FINAL">Final</option><option value="DRAFT">Draf</option></select></div>
          </>}
          {kind === 'RTL' && <div><label htmlFor="reports-rtl-state">Status tindakan RTL</label><select id="reports-rtl-state" value={filters.state} onChange={e => changeFilter('state', e.target.value)}><option value="">Semua status RTL</option><option value="OPEN">Belum mulai</option><option value="IN_PROGRESS">Dalam proses</option><option value="REVIEW">Menunggu verifikasi</option><option value="CLOSED">Selesai terverifikasi</option></select></div>}
        </div>
        <p className="reports-hint">Tanggal/tahun/triwulan menyaring kegiatan aktual; periode sumber program atau baseline tidak menggantikan tanggal pelaksanaan. Rincian filter dan waktu data tampil pada pratinjau.</p>
        {filters.quarter && !filters.year && <p role="alert" className="reports-invalid">Pilih tahun kalender untuk filter triwulan.</p>}
        {!validDates && <p role="alert" className="reports-invalid">Tanggal akhir tidak boleh mendahului tanggal mulai.</p>}
        {kind === 'RHK' && <section className="reports-rhk" aria-label="Pilihan kegiatan eviden RHK">
          <label htmlFor="reports-rhk-text">RHK / indikator kinerja individu / rencana aksi pengawas</label><textarea id="reports-rhk-text" required maxLength={8000} value={rhkText} onChange={e => { invalidate(); setRhkText(e.target.value); }} placeholder="Tuliskan sesuai SKP Anda; isian ini tidak menyatakan persetujuan instansi." />
          <fieldset className="reports-activities"><legend>Pilih kegiatan aktual terkonfirmasi</legend><p>Tidak ada kegiatan dipilih otomatis. Pilihan akan diperiksa kembali terhadap cakupan oleh layanan laporan.</p>{activities.map((a, index) => <div className="reports-check" key={a.id}><input id={`reports-activity-${index}`} type="checkbox" checked={selectedActivityIds.includes(a.id)} onChange={e => { invalidate(); setSelectedActivityIds(previous => e.target.checked ? [...previous, a.id] : previous.filter(id => id !== a.id)); }} /><label htmlFor={`reports-activity-${index}`}>{activityLabel(a)}</label></div>)}{!activities.length && <p className="reports-empty">Belum ada data kegiatan aktual. Konfirmasikan kegiatan pada Supervisi/RTL terlebih dahulu; rencana tidak dihitung sebagai realisasi.</p>}<p role="status">{selectedActivityIds.length} kegiatan dipilih secara eksplisit.</p></fieldset>
          <p className="reports-hint">Tinjau dan sesuaikan dengan SKP resmi Anda. Ekspor hanya rujukan laporan/bukti, bukan bundel lampiran, database, atau pengesahan RHK.</p>
        </section>}
      </fieldset>
      <div className="reports-actions"><button type="submit" disabled={!canPreview}>{busy ? 'Sedang diproses…' : 'Tampilkan pratinjau'}</button><span className="reports-muted">Data tetap lokal. Tidak ada laporan dikirim ke server.</span></div>
    </form>

    {report ? <>
      {stale && <div className="reports-notice warning" role="status">Pratinjau belum mutakhir atau filter berubah. Klik Tampilkan pratinjau dan periksa kembali sebelum ekspor.</div>}
      <article className={`reports-card reports-preview${stale ? ' reports-stale' : ''}`} aria-label="Pratinjau laporan">
        <div className="reports-section-head"><div><span className="reports-eyebrow">PRATINJAU • SUMBER DATABASE LOKAL</span><h3 ref={previewHeading} tabIndex={-1}>{report.title}</h3></div><span className="reports-badge">{report.label || 'Label tidak tersedia'}</span></div>
        <p className="reports-preview-meta">Waktu data: {report.generatedAt || 'Tidak tersedia'} · Revisi: <Value value={report.revision} /></p>
        <section aria-label="Identitas laporan"><h4>Identitas dari sumber laporan</h4><Value value={report.identity} /></section>
        <details><summary>Filter yang digunakan</summary><Value value={report.filter} /></details>
        {report.sections.length ? report.sections.map((section, index) => <section className="reports-model-section" key={index}><h4>{section.title}</h4>{section.rows?.length ? <div className="reports-table-scroll" role="region" aria-label={section.title || 'Tabel laporan'} tabIndex={0}><table><caption className="reports-sr-only">{section.title}</caption><thead><tr>{section.headers.map((header, i) => <th scope="col" key={i}><Value value={header} /></th>)}</tr></thead><tbody>{section.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{String(section.headers[j] ?? '').includes('%') && (typeof cell === 'number' || cell === null) ? (cell === null ? 'Belum dapat dihitung' : cell.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })) : <Value value={cell} />}</td>)}</tr>)}</tbody></table></div> : <p className="reports-empty">Belum ada data pada bagian ini. Periksa menu sumber dan cakupan filter.</p>}</section>) : <p className="reports-empty">Belum ada data. Periksa menu Supervisi, Program Pengawasan atau RTL sesuai jenis laporan.</p>}
        <section><h4>Catatan dan batas interpretasi</h4><Value value={report.notes} /></section>
        <details><summary>Referensi sumber laporan</summary><Value value={report.sourceRefs} /></details>
      </article>
      <section className="reports-card reports-export" aria-label="Simpan laporan ke komputer"><h3>Simpan laporan yang telah ditinjau</h3><p>PDF/XLSX adalah file biasa yang belum terenkripsi. Lindungi akses dan bagikan hanya sesuai kewenangan. File laporan bukan backup database. Gunakan data fiktif selama SIMULASI.</p>
        <div className="reports-check"><input id="reports-landscape" type="checkbox" checked={landscape} disabled={busy} onChange={e => setLandscape(e.target.checked)} /><label htmlFor="reports-landscape">PDF A4 landscape untuk tabel lebar (default portrait)</label></div>
        <div className="reports-check"><input id="reports-privacy" type="checkbox" checked={privacy} disabled={busy || stale} onChange={e => setPrivacy(e.target.checked)} /><label htmlFor="reports-privacy">Saya telah meninjau isi, identitas, sumber dan filter pratinjau ini serta memahami risiko privasi berkas ekspor.</label></div>
        <div className="reports-actions"><button type="button" disabled={busy || stale || !privacy} onClick={() => void exportFile('PDF')}>Cetak / Simpan PDF</button><button type="button" className="quiet" disabled={busy || stale || !privacy} onClick={() => void exportFile('XLSX')}>Ekspor Excel</button></div><p className="reports-hint">Dialog penyimpanan sistem akan dibuka. Pilih lokasi di komputer; membatalkan dialog bukan ekspor berhasil. Perubahan sumber setelah pratinjau akan diperiksa kembali sebelum ekspor.</p>
        {saved && <div className="reports-saved"><h4>Berkas berhasil disimpan</h4><p className="reports-path">{saved.path ?? saved.filePath ?? 'Lokasi berkas tidak dikembalikan oleh layanan.'}</p>{openButtons(saved)}</div>}
      </section>
    </> : <div className="reports-empty"><h3>Pratinjau belum dibuat</h3><p>Pilih jenis dan cakupan laporan, lalu tampilkan pratinjau. Tidak ada angka, narasi faktual atau tanda tangan yang dibuat otomatis oleh halaman ini.</p></div>}

    <section className="reports-card reports-history" aria-label="Riwayat ekspor lokal"><div className="reports-section-head"><div><h3>Riwayat ekspor lokal</h3><p>Riwayat berkas tersimpan, bukan daftar cadangan database.</p></div><button type="button" className="quiet" disabled={busy} onClick={() => void loadHistory()}>Muat ulang riwayat</button></div>{historyError && <p role="alert" className="reports-invalid">{historyError}</p>}{history.length ? <ul className="reports-history-list">{history.map((entry, i) => <li key={entry.id ?? i}><div><strong>{entry.title ?? kinds.find(([id]) => id === entry.kind)?.[1] ?? 'Laporan'}</strong><p>{[entry.format, entry.createdAt ?? entry.generatedAt ?? entry.exportedAt, entry.label].filter(Boolean).join(' · ')}</p><p className="reports-path">{entry.path ?? entry.filePath ?? 'Lokasi tidak tersedia'}</p></div>{openButtons(entry)}</li>)}</ul> : !historyError && <p className="reports-empty">Belum ada data riwayat ekspor. Pembatalan atau kegagalan bukan ekspor berhasil.</p>}</section>
  </section>;
}
