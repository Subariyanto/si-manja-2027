import React, { FormEvent, useEffect, useState } from 'react';
import type { SchoolsAPI, SchoolStats } from '../../shared/schools';
import SchoolsPage from './SchoolsPage';
import MappingPage, {SettingsMaster} from './MappingPage';
import SupervisionPage from './SupervisionPage';
import RTLPage from './RTLPage';
import ReportsPage from './ReportsPage';
import type {SupervisionAPI} from '../../shared/supervision';
import PlanningPage from './PlanningPage';
import type {ReportsAPI} from '../../shared/reports';
import type {PlanningAPI} from '../../shared/planning';
import type {MappingAPI} from '../../shared/mapping';

type SimanjaInfo = {
  accountId: string;
  profileKey: string;
  dbPath: string;
  profileRoot: string;
  masterVersion: string;
  indicatorCount: number;
  themeCount: number;
  schemaVersion: number;
  sqliteVersion: string;
  profileName: string;
  launchCount: number;
};

declare global {
  interface Window {
    simanjaSupervisionFlush?:()=>Promise<boolean>;
    simanjaRTLFlush?:()=>Promise<boolean>;
    simanja: {
      info(): Promise<SimanjaInfo>;
      saveProfile(profile: { name: string }): Promise<void>;
      schools: SchoolsAPI;
      mapping: MappingAPI;
      planning: PlanningAPI;
      supervision: SupervisionAPI;
      reports: ReportsAPI;
      rtl: Record<string,(payload?:any)=>Promise<any>>;
    };
  }
}

const menus = [
  ['Beranda', 'home'],
  ['Madrasah Binaan', 'building'],
  ['Pemetaan Mutu', 'map'],
  ['Program Pengawasan', 'calendar'],
  ['Supervisi Manajerial', 'clipboard'],
  ['Tindak Lanjut dan Evaluasi', 'progress'],
  ['Laporan', 'report'],
  ['Pengaturan', 'settings'],
] as const;

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.JSX.Element> = {
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
    building: <><path d="M4 21V5l8-3 8 3v16M2 21h20"/><path d="M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01M10 21v-5h4v5"/></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Z"/><path d="M9 3v15M15 6v15"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01"/></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h3"/></>,
    progress: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/><path d="m3 5 4-3 4 3 5-3 5 3"/></>,
    report: <><path d="M6 2h9l4 4v16H6Z"/><path d="M14 2v5h5M9 12h6M9 16h6"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></>,
    database: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function App() {
  const [active, setActive] = useState('Beranda');
  const [info, setInfo] = useState<SimanjaInfo | null>(null);
  const [name, setName] = useState('');
  const [schoolStats,setSchoolStats]=useState<SchoolStats|null>(null);
  const refreshSchoolStats=()=>window.simanja.schools.stats().then(setSchoolStats).catch(()=>setSchoolStats(null));
  useEffect(()=>{if(active==='Beranda')void refreshSchoolStats();},[active]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function loadInfo() {
    setLoading(true);
    try {
      const data = await window.simanja.info();
      setInfo(data);
      setName(data.profileName);
      setMessage(null);
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Informasi aplikasi tidak dapat dimuat.' });
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadInfo(); }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) { setMessage({ kind: 'error', text: 'Nama profil simulasi tidak boleh kosong.' }); return; }
    setSaving(true); setMessage(null);
    try {
      await window.simanja.saveProfile({ name: cleanName });
      const refreshed = await window.simanja.info();
      setInfo(refreshed); setName(refreshed.profileName);
      setMessage({ kind: 'success', text: 'Tersimpan' });
    } catch (error) {
      setMessage({ kind: 'error', text: error instanceof Error ? error.message : 'Profil tidak dapat disimpan.' });
    } finally { setSaving(false); }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><span>SM</span></div>
        <div><strong>SI-MANJA</strong><small>2027</small></div>
      </div>
      <div className="nav-label">MENU UTAMA</div>
      <nav aria-label="Navigasi utama">
        {menus.map(([label, icon]) => <button key={label} className={active === label ? 'nav-item active' : 'nav-item'} onClick={async () => { if(active==='Supervisi Manajerial'&&window.simanjaSupervisionFlush&&!await window.simanjaSupervisionFlush())return;if(active==='Tindak Lanjut dan Evaluasi'&&window.simanjaRTLFlush&&!await window.simanjaRTLFlush())return;setActive(label);setMessage(null); }}>
          <Icon name={icon}/><span>{label}</span>{active === label && <i/>}
        </button>)}
      </nav>
      <div className="sidebar-footer">
        <div className="developer-avatar">S</div>
        <div><span>Dikembangkan oleh</span><strong>Subariyanto, S.Pd., M.Pd.I.</strong><small>Pokjawas Madrasah Kab. Jember</small></div>
      </div>
    </aside>

    <main>
      <header className="topbar">
        <div><p>Sistem Informasi Supervisi Manajerial Madrasah</p><h1>{active}</h1></div>
        <div className="profile-chip">
          <div className="profile-icon">{info?.profileName?.charAt(0).toUpperCase() || 'P'}</div>
          <div><small>PROFIL SIMULASI</small><strong>{loading ? 'Memuat…' : info?.profileName || 'Belum tersedia'}</strong></div>
          <span className="status-dot" title="Profil lokal"/>
        </div>
      </header>

      <div className="content">
        {active === 'Beranda' ? <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow"><i/> RUANG KERJA PENGAWAS MADRASAH</span>
              <h2>Kelola pengawasan<br/><em>lebih terarah.</em></h2>
              <p>SI-MANJA 2027 menyatukan pemetaan mutu, program pengawasan, supervisi, dan evaluasi dalam satu ruang kerja lokal yang rapi.</p>
              <button className="primary-action" onClick={() => setActive('Pemetaan Mutu')}>Lihat kerangka pemetaan <Icon name="chevron" size={18}/></button>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
              <div className="visual-card back"><span/><span/><span/></div>
              <div className="visual-card front"><div className="mini-head"><b>Ilustrasi • bukan data</b><i/></div><div className="mini-chart"><span/><span/><span/><span/><span/></div><div className="mini-lines"><i/><i/><i/></div></div>
              <div className="gold-badge">✓</div>
            </div>
          </section>

          <section className="school-stats" aria-label="Ringkasan madrasah aktual">{(['total','RA','MI','MTs','MA','MAK'] as const).map(k=><article key={k}><span>{k==='total'?'MADRASAH AKTIF':k}</span><strong data-testid={`dashboard-${k}`}>{schoolStats?.[k]??'—'}</strong></article>)}</section>
          <section className="section-head"><div><span>FONDASI DATA</span><h3>Master Pengawasan 2027</h3></div><p>Struktur data utama tersedia secara lokal di perangkat ini.</p></section>
          <div className="stats-grid">
            <article><div className="stat-icon emerald"><Icon name="clipboard"/></div><div><strong>{info?.themeCount ?? '—'}</strong><span>Komponen</span></div><small>Area utama pengawasan</small></article>
            <article><div className="stat-icon gold"><Icon name="progress"/></div><div><strong>{info?.indicatorCount ?? '—'}</strong><span>Indikator</span></div><small>Instrumen pemetaan mutu</small></article>
            <article><div className="stat-icon slate"><Icon name="database"/></div><div><strong>DRAF</strong><span>Master data</span></div><small>Versi {info?.masterVersion || '—'}</small></article>
          </div>
          <div className="local-note"><Icon name="database"/><div><strong>Local-first & privat</strong><span>Data SIMULASI saja • SQLite dan bukti lokal. Backup terenkripsi belum tersedia; bukan untuk produksi.</span></div><span className="local-pill">MODE SIMULASI</span></div>
        </> : active === 'Madrasah Binaan' ? <SchoolsPage onChanged={()=>void refreshSchoolStats()}/> : active === 'Pemetaan Mutu' ? <MappingPage api={window.simanja.mapping}/> : active === 'Program Pengawasan' ? <PlanningPage api={window.simanja.planning}/> : active === 'Supervisi Manajerial' ? <SupervisionPage api={window.simanja.supervision}/> : active === 'Tindak Lanjut dan Evaluasi' ? <RTLPage/> : active === 'Laporan' ? <ReportsPage/> : active === 'Pengaturan' ? <section className="settings-page">
          <div className="page-intro"><span>PREFERENSI LOKAL</span><h2>Pengaturan profil simulasi</h2><p>Atur identitas profil yang tampil di ruang kerja SI-MANJA pada perangkat ini.</p></div>
          <div className="settings-grid">
            <form className="settings-card" onSubmit={save}>
              <div className="card-title"><div className="stat-icon emerald"><Icon name="settings"/></div><div><h3>Profil simulasi</h3><p>Nama ini hanya digunakan sebagai identitas ruang kerja lokal.</p></div></div>
              <label htmlFor="profile-name">Nama profil simulasi</label>
              <input id="profile-name" value={name} onChange={e => setName(e.target.value)} disabled={loading || saving} placeholder="Masukkan nama profil"/>
              <div className="form-actions"><button className="save-button" disabled={loading || saving}>{saving ? 'Menyimpan…' : 'Simpan profil'}</button>{message && <span className={`message ${message.kind}`} role="status">{message.kind === 'success' ? '✓ ' : ''}{message.text}</span>}</div>
            </form>
            <article className="database-card"><div className="card-title"><div className="stat-icon gold"><Icon name="database"/></div><div><h3>Penyimpanan lokal</h3><p>Informasi teknis basis data profil aktif.</p></div></div><dl><div><dt>Lokasi basis data</dt><dd data-testid="db-path">{loading ? 'Memuat…' : info?.dbPath || 'Tidak tersedia'}</dd></div><div><dt>Versi SQLite</dt><dd>{info?.sqliteVersion || '—'}</dd></div><div><dt>Versi skema</dt><dd>{info?.schemaVersion ?? '—'}</dd></div></dl></article>
          </div>
          <SettingsMaster api={window.simanja.mapping}/>
        </section> : <section className="placeholder-page"><div className="placeholder-icon"><Icon name={menus.find(m => m[0] === active)?.[1] || 'home'} size={32}/></div><span>MODUL SI-MANJA 2027</span><h2>{active}</h2><p>Kerangka navigasi modul telah tersedia. Fitur pengelolaan data akan dikembangkan pada tahap berikutnya.</p></section>}
      </div>
    </main>
  </div>;
}
