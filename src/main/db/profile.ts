import Database from 'better-sqlite3'
import {migrateSupervisionV3,SUPERVISION_V3_SHA256} from './supervision-migration'
import {migrateRtlV4} from './rtl-migration'
import {migratePlanningV2,PLANNING_V2_SHA256} from './planning-migration'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, lstatSync } from 'node:fs'
import { join } from 'node:path'

export const SIMULATION_ACCOUNT = 'SIMULATION-PENGAWAS-2027'
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
// JSON-compatible canonicalization, matching Python ensure_ascii=False/sort_keys reference.
export function canonical(v:any):string { return v===null || typeof v!=='object' ? JSON.stringify(v) : Array.isArray(v) ? '['+v.map(canonical).join(',')+']' : '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}' }
export function validateMaster(m:any) {
 if(m.themes?.length!==8 || m.indicators?.length!==24 || typeof m.instrument_version!=='string') throw Error('MASTER_INVALID')
 const ids=new Set(m.indicators.map((i:any)=>i.id)), refs=new Set(m.sources.map((s:any)=>s.id)),themes=new Set(m.themes.map((t:any)=>t.id))
 if(ids.size!==24 || Array.from({length:24},(_,i)=>`SM${String(i+1).padStart(2,'0')}`).some(id=>!ids.has(id))) throw Error('MASTER_IDS')
 for(const item of m.indicators) {
  if(!themes.has(item.theme_id)||Object.keys(item.rubric).sort().join(',')!=='0,1,2,3'||new Set(item.note_options.map((o:any)=>o.compatible_score)).size!==4||item.note_options.some((o:any)=>!o.requires_confirmation||![0,1,2,3].includes(o.compatible_score))||item.regulatory_refs.some((r:any)=>!refs.has(r.source_id))) throw Error('MASTER_CONTENT')
 }
}
function rejectSymlink(path:string) { if(existsSync(path) && lstatSync(path).isSymbolicLink()) throw Error('UNSAFE_PATH') }
export function openProfile(base:string, accountId:string, reference:string) {
 const profileKey=hash(accountId), profileRoot=join(base,'Profiles',profileKey), dbPath=join(profileRoot,'Data','simanja.db')
 rejectSymlink(base); rejectSymlink(join(base,'Profiles')); rejectSymlink(profileRoot)
 for(const name of ['Data','Bukti','Backup','Laporan','Log']) {const p=join(profileRoot,name);rejectSymlink(p);mkdirSync(p,{recursive:true,mode:0o700});if(process.platform!=='win32')chmodSync(p,0o700)}
 rejectSymlink(dbPath)
 const master=JSON.parse(readFileSync(join(reference,'master.json'),'utf8'));validateMaster(master)
 const existing=existsSync(dbPath)
 const configure=(db:Database.Database)=> {db.pragma('foreign_keys=ON');db.pragma('busy_timeout=5000');db.pragma('journal_mode=WAL');db.pragma('synchronous=FULL')}
 if(!existing) {
  const staging=dbPath+'.initializing'
  // An interrupted initialization is never overwritten automatically.
  if(existsSync(staging))throw Error('INITIALIZATION_RECOVERY_REQUIRED')
  writeFileSync(staging,'',{flag:'wx',mode:0o600})
  const db=new Database(staging)
  try {
   configure(db)
   const schema=readFileSync(join(reference,'schema.sql'),'utf8')
   db.exec(schema)
   db.transaction(()=> {
    db.prepare('INSERT INTO db_meta(singleton,account_id) VALUES(1,?)').run(accountId)
    const json=canonical(master)
    db.prepare('INSERT INTO instrument_versions(version_id,schema_version,release_status,sha256,master_json) VALUES(?,?,?,?,?)').run(master.instrument_version,master.schema_version,'DRAFT',hash(json),json)
    const stmt=db.prepare('INSERT INTO master_indicators VALUES(?,?,?,?,?,?)')
    for(const i of master.indicators) stmt.run(master.instrument_version,i.id,i.theme_id,i.number,i.title,canonical(i))
    db.prepare("INSERT INTO supervisor_profile(singleton,name,rank,institution,district) VALUES(1,?,'LAINNYA',?,?)").run('Pengawas Simulasi','Pokjawas Madrasah Kabupaten Jember','Jember')
    db.exec('CREATE TABLE app_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,sha256 TEXT NOT NULL,applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')
    db.prepare('INSERT INTO schema_migrations(version,sha256) VALUES(1,?)').run(hash(schema))
    db.prepare("INSERT INTO audit_log(entity,entity_id,event) VALUES('profile',?,'INITIALIZE_SIMULATION')").run(accountId)
   })()
   db.pragma('wal_checkpoint(TRUNCATE)');db.close();renameSync(staging,dbPath)
  } catch(e){if(db.open)db.close();throw e}
 }
 const db=new Database(dbPath,{fileMustExist:true})
 try {
  configure(db)
  if(![1,2,3,4].includes(Number(db.pragma('user_version',{simple:true}))))throw Error('UNSUPPORTED_SCHEMA')
  if((db.prepare('SELECT account_id FROM db_meta WHERE singleton=1').get() as any)?.account_id!==accountId)throw Error('ACCOUNT_MISMATCH')
  if(db.pragma('quick_check',{simple:true})!=='ok'||(db.pragma('foreign_key_check') as unknown[]).length)throw Error('DATABASE_INTEGRITY')
  const stored=db.prepare('SELECT master_json,sha256 FROM instrument_versions WHERE version_id=?').get(master.instrument_version) as any
  if(!stored || hash(stored.master_json)!==stored.sha256 || stored.sha256!==hash(canonical(master)))throw Error('MASTER_HASH_MISMATCH')
  const migration=db.prepare('SELECT sha256 FROM schema_migrations WHERE version=1').get() as any
  if(migration?.sha256!==hash(readFileSync(join(reference,'schema.sql'),'utf8')))throw Error('MIGRATION_HASH_MISMATCH')
  if(Number(db.pragma('user_version',{simple:true}))<3)migratePlanningV2(db)
  else if((db.prepare('SELECT sha256 FROM schema_migrations WHERE version=2').get() as any)?.sha256!==PLANNING_V2_SHA256)throw Error('MIGRATION_HASH_MISMATCH: planning v2')
  if(Number(db.pragma('user_version',{simple:true}))<=3)migrateSupervisionV3(db)
  else if((db.prepare('SELECT sha256 FROM schema_migrations WHERE version=3').get() as any)?.sha256!==SUPERVISION_V3_SHA256)throw Error('MIGRATION_HASH_MISMATCH: supervision v3')
  migrateRtlV4(db)
  db.transaction(()=>{
   db.prepare("INSERT INTO app_settings VALUES('launchCount','1') ON CONFLICT(key) DO UPDATE SET value=CAST(CAST(value AS INTEGER)+1 AS TEXT)").run()
   db.prepare("INSERT INTO audit_log(entity,entity_id,event) VALUES('profile',?,'OPEN_SIMULATION')").run(accountId)
  })()
 }catch(e){db.close();throw e}
 return {
  db,dbPath,profileRoot,profileKey,master,
  info:()=>({accountId,profileKey,dbPath,profileRoot,masterVersion:master.instrument_version,indicatorCount:(db.prepare('SELECT count(*) n FROM master_indicators').get() as any).n,themeCount:master.themes.length,schemaVersion:db.pragma('user_version',{simple:true}) as number,sqliteVersion:(db.prepare('SELECT sqlite_version() v').get() as any).v,profileName:(db.prepare('SELECT name FROM supervisor_profile WHERE singleton=1').get() as any).name,launchCount:Number((db.prepare("SELECT value FROM app_settings WHERE key='launchCount'").get() as any).value)}),
  saveProfile:(name:string)=>db.transaction(()=>{
   db.prepare('UPDATE supervisor_profile SET name=? WHERE singleton=1').run(name)
   db.prepare("INSERT INTO audit_log(entity,entity_id,event) VALUES('profile',?,'SAVE_SIMULATION_NAME')").run(accountId)
  })(),
  close:()=>{if(db.open){db.pragma('wal_checkpoint(TRUNCATE)');db.close()}}
 }
}
