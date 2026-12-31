import type Database from 'better-sqlite3'
import {createHash, randomUUID} from 'node:crypto'
import {constants, closeSync, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, renameSync, unlinkSync, writeSync} from 'node:fs'
import {basename, dirname, extname, isAbsolute, join, parse, resolve} from 'node:path'
import {TextDecoder} from 'node:util'
import {z} from 'zod'

const MAX_BYTES=10*1024*1024
const uuid=z.string().uuid()
const scopeSchema=z.object({visitId:uuid,indicatorId:z.string().regex(/^SM(?:0[1-9]|1[0-9]|2[0-4])$/)}).strict()
const attachSchema=scopeSchema.extend({expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),expectedVisitRevision:z.number().int().nonnegative(),purpose:z.enum(['BUKTI','HASIL'])}).strict()
const inspectSchema=scopeSchema.extend({fileId:uuid}).strict()
const detachSchema=inspectSchema.extend({expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),expectedVisitRevision:z.number().int().nonnegative(),confirmed:z.literal(true)}).strict()
const rtlStageSchema=z.object({rtlId:uuid,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1)}).strict()
const sourceSchema=z.string().min(1).max(32768).refine(p=>isAbsolute(p)&&!p.includes('\0')&&!p.split(/[\\/]/).includes('..'),'Absolute native-dialog path required')
const FILE_NAME=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(png|jpg|pdf|txt)$/i
const STAGE_NAME=/^\.stage-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.tmp$/i
const TYPES={png:'image/png',jpg:'image/jpeg',pdf:'application/pdf',txt:'text/plain'} as const
interface FileRow {id:string;rel_path:string;original_name:string;mime:string;size_bytes:number;sha256:string;created_at:string;purpose:'BUKTI'|'HASIL';indicator_id:string}
type Scope=z.infer<typeof scopeSchema>
export interface StagedRTLFile {id:string;originalName:string;mime:string;sizeBytes:number;sha256:string;createdAt:string}

/**
 * Main-process only. sourcePath MUST come directly from a native dialog in the
 * parent IPC handler, never from renderer arguments. This helper does not grant
 * renderer path authority and must not itself be exposed as a generic IPC API.
 *
 * Crash protocol: private stage -> fsync -> same-directory rename -> directory
 * fsync -> SQLite metadata/link/audit commit. A pre-commit crash may leave a
 * stage or final orphan. Only exact, unreferenced stage names are reconciled;
 * final orphans and all historical immutable files are deliberately preserved.
 * Filesystem+SQLite cannot be atomically committed together. Missing/corrupt
 * committed files fail closed on inspect/verifyVisit (call before finalization).
 * Profile directories must remain private to this process/account; this is not
 * an antivirus or a defense against an attacker with same-user directory-write
 * privileges. Allowed headers are checked; PDF is never rendered or launched.
 */
export class EvidenceFiles {
 private readonly root:string
 private readonly directory:string
 constructor(private readonly db:Database.Database,profileRoot:string,private readonly accountId:string){
  this.root=resolve(sourceSchema.parse(profileRoot))
  this.assertAccount()
  this.assertDirectory(this.root)
  this.directory=join(this.root,'Bukti')
  try{mkdirSync(this.directory,{mode:0o700})}catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e}
  this.assertStorage()
  this.reconcileStaging()
 }

 /**
  * MAIN ONLY: sourcePath comes from a native dialog, never renderer input.
  * commit must synchronously CREATE a progress/verification, link this file,
  * bump the RTL revision exactly once, and audit its domain change. It runs in
  * this immediate transaction; throwing rolls back metadata, links and history.
  * Verification attachments cannot be appended after confirmation/creation.
  * Do not invoke inside an outer transaction: disk cleanup must observe the
  * actual commit, not merely release a SQLite savepoint.
  */
 stageRTL<T>(payload:unknown,sourcePath:string,commit:(file:StagedRTLFile)=>T):T{
  const p=rtlStageSchema.parse(payload),source=sourceSchema.parse(sourcePath)
  if(this.db.inTransaction)throw Error('EVIDENCE_OUTER_TRANSACTION_REJECTED')
  if(typeof commit!=='function')throw Error('EVIDENCE_COMMIT_REQUIRED')
  let stage:string|undefined,final:string|undefined,ownedStage=false,ownedFinal=false
  try{
   return this.db.transaction(()=>{
    this.assertAccount();this.assertStorage();this.assertMutableRTL(p.rtlId,p.expectedRevision)
    const priorProgress=new Set((this.db.prepare('SELECT id FROM rtl_progress WHERE rtl_id=?').all(p.rtlId) as {id:string}[]).map(r=>r.id))
    const priorVerifications=new Set((this.db.prepare('SELECT id FROM rtl_verification WHERE rtl_id=?').all(p.rtlId) as {id:string}[]).map(r=>r.id))
    const bytes=this.readRegular(source),extension=extname(source).toLowerCase(),ext=extension==='.jpeg'?'jpg':extension.slice(1)
    if(!(ext in TYPES))throw Error('EVIDENCE_TYPE_REJECTED')
    this.validateContent(bytes,ext as keyof typeof TYPES)
    const id=randomUUID(),name=`${id}.${ext}`,relPath=`Bukti/${name}`
    final=join(this.directory,name);stage=join(this.directory,`.stage-${randomUUID()}.tmp`)
    const fd=openSync(stage,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|(constants.O_NOFOLLOW||0),0o600)
    ownedStage=true
    try{
     let n=0;while(n<bytes.length){const count=writeSync(fd,bytes,n,bytes.length-n);if(!count)throw Error('EVIDENCE_WRITE_FAILED');n+=count}
     if(process.platform!=='win32')fchmodSync(fd,0o400)
     fsyncSync(fd)
    }finally{closeSync(fd)}
    this.assertStorage()
    try{lstatSync(final);throw Error('EVIDENCE_DESTINATION_EXISTS')}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e}
    renameSync(stage,final);stage=undefined;ownedFinal=true;this.syncDirectory()
    const sha256=createHash('sha256').update(bytes).digest('hex'),mime=TYPES[ext as keyof typeof TYPES]
    this.db.prepare('INSERT INTO files(id,rel_path,original_name,mime,size_bytes,sha256) VALUES(?,?,?,?,?,?)').run(id,relPath,this.safeName(source),mime,bytes.length,sha256)
    const row=this.db.prepare('SELECT * FROM files WHERE id=?').get(id) as FileRow
    const result=commit({id,originalName:row.original_name,mime,sizeBytes:bytes.length,sha256,createdAt:row.created_at})
    if(result&&typeof (result as any).then==='function')throw Error('EVIDENCE_ASYNC_COMMIT_REJECTED')
    this.assertAccount();this.assertMutableRTL(p.rtlId,p.expectedRevision+1)
    const progress=this.db.prepare('SELECT p.id,p.rtl_id FROM progress_files pf JOIN rtl_progress p ON p.id=pf.progress_id WHERE pf.file_id=?').all(id) as {id:string;rtl_id:string}[]
    const verifications=this.db.prepare('SELECT v.id,v.rtl_id FROM verification_files vf JOIN rtl_verification v ON v.id=vf.verification_id WHERE vf.file_id=?').all(id) as {id:string;rtl_id:string}[]
    const link=progress[0]??verifications[0]
    if(progress.length+verifications.length!==1||!link||link.rtl_id!==p.rtlId||progress.some(r=>priorProgress.has(r.id))||verifications.some(r=>priorVerifications.has(r.id))||this.db.prepare('SELECT 1 FROM response_files WHERE file_id=?').get(id))throw Error('EVIDENCE_RTL_LINK_INVALID')
    this.verifiedBytes(row)
    this.db.prepare("INSERT INTO audit_log(entity,entity_id,event,detail) VALUES('rtl',?,'EVIDENCE_ATTACH',?)").run(p.rtlId,JSON.stringify({accountId:this.accountId,fileId:id,referenceId:link.id,target:progress.length?'PROGRESS':'VERIFICATION',sha256,previousRevision:p.expectedRevision,revision:p.expectedRevision+1}))
    return result
   }).immediate()
  }catch(e){
   if(ownedStage&&stage)this.removeOwned(stage)
   if(ownedFinal&&final){try{if(!this.db.prepare('SELECT id FROM files WHERE rel_path=?').get(`Bukti/${basename(final)}`))this.removeOwned(final)}catch{/* Preserve ambiguous files. */}}
   throw e
  }
 }

 /** MAIN ONLY. Caller owns reference authorization; bytes use the same strict verifier. */
 verifyFileIds(ids:unknown){
  const parsed=z.array(uuid).max(1000).parse(ids)
  return this.db.transaction(()=>{
   this.assertAccount();this.assertStorage()
   const files=[...new Set(parsed)].map(id=>{
    const row=this.db.prepare('SELECT * FROM files WHERE id=?').get(id) as FileRow|undefined
    if(!row)throw Error(`EVIDENCE_NOT_FOUND: ${id}`)
    this.verifiedBytes(row)
    return {id:row.id,originalName:row.original_name,mime:row.mime,sizeBytes:row.size_bytes,sha256:row.sha256,createdAt:row.created_at,integrity:{ok:true as const}}
   })
   return {ok:true as const,files}
  })()
 }

 attach(payload:unknown,sourcePath:string){
  const p=attachSchema.parse(payload),source=sourceSchema.parse(sourcePath)
  let stage:string|undefined,final:string|undefined,ownedStage=false,ownedFinal=false
  try{
   return this.db.transaction(()=>{
    this.assertAccount();this.assertStorage();this.mutableResponse(p,p.expectedRevision);if((this.db.prepare('SELECT revision FROM visits WHERE id=?').get(p.visitId) as any)?.revision!==p.expectedVisitRevision)throw Error('STALE_VISIT_REVISION')
    const bytes=this.readRegular(source),extension=extname(source).toLowerCase()
    const ext=extension==='.jpeg'?'jpg':extension.slice(1)
    if(!(ext in TYPES))throw Error('EVIDENCE_TYPE_REJECTED')
    this.validateContent(bytes,ext as keyof typeof TYPES)
    const id=randomUUID(),name=`${id}.${ext}`,relPath=`Bukti/${name}`
    final=join(this.directory,name);stage=join(this.directory,`.stage-${randomUUID()}.tmp`)
    // wx prevents overwriting anything; no source pathname is used as a destination.
    const fd=openSync(stage,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|(constants.O_NOFOLLOW||0),0o600)
    ownedStage=true
    try{
     let n=0;while(n<bytes.length){const count=writeSync(fd,bytes,n,bytes.length-n);if(!count)throw Error('EVIDENCE_WRITE_FAILED');n+=count}
     if(process.platform!=='win32')fchmodSync(fd,0o400)
     fsyncSync(fd)
    }finally{closeSync(fd)}
    this.assertStorage()
    try{lstatSync(final);throw Error('EVIDENCE_DESTINATION_EXISTS')}catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e}
    renameSync(stage,final);stage=undefined;ownedFinal=true;this.syncDirectory()
    const sha256=createHash('sha256').update(bytes).digest('hex'),mime=TYPES[ext as keyof typeof TYPES]
    // Always increment the response revision, even if already unconfirmed.
    // Reset BEFORE link mutation, preserving attachment_*_confirmed triggers.
    this.resetResponse(p,p.expectedRevision)
    this.db.prepare('INSERT INTO files(id,rel_path,original_name,mime,size_bytes,sha256) VALUES(?,?,?,?,?,?)').run(id,relPath,this.safeName(source),mime,bytes.length,sha256)
    this.db.prepare('INSERT INTO response_files(visit_id,indicator_id,file_id,purpose) VALUES(?,?,?,?)').run(p.visitId,p.indicatorId,id,p.purpose)
    this.audit(p,'EVIDENCE_ATTACH',{fileId:id,purpose:p.purpose,sha256,previousRevision:p.expectedRevision,revision:p.expectedRevision+1,confirmationReset:true})
    const visitRevision=this.bumpVisit(p.visitId)
    const row=this.linked({...p,fileId:id})
    return {file:this.metadata(row),revision:p.expectedRevision+1,responseRevision:p.expectedRevision+1,visitRevision,confirmed:false as const,integrity:{ok:true as const}}
   }).immediate()
  }catch(e){
   // Never delete existing files or a file whose metadata committed successfully.
   if(ownedStage&&stage)this.removeOwned(stage)
   if(ownedFinal&&final){
    const rel=`Bukti/${basename(final)}`
    try{if(!this.db.prepare('SELECT id FROM files WHERE rel_path=?').get(rel))this.removeOwned(final)}catch{/* Uncertain DB state: preserve the orphan rather than risk history. */}
   }
   throw e
  }
 }

 detach(payload:unknown){
  const p=detachSchema.parse(payload)
  return this.db.transaction(()=>{
   this.assertAccount();this.assertStorage();this.mutableResponse(p,p.expectedRevision);if((this.db.prepare('SELECT revision FROM visits WHERE id=?').get(p.visitId) as any)?.revision!==p.expectedVisitRevision)throw Error('STALE_VISIT_REVISION')
   const row=this.linked(p)
   this.resetResponse(p,p.expectedRevision)
   this.db.prepare('DELETE FROM response_files WHERE visit_id=? AND indicator_id=? AND file_id=?').run(p.visitId,p.indicatorId,p.fileId)
   this.audit(p,'EVIDENCE_DETACH',{fileId:p.fileId,purpose:row.purpose,reason:'USER_CONFIRMED_DETACH',previousRevision:p.expectedRevision,revision:p.expectedRevision+1,confirmationReset:true,physicalFilePreserved:true})
   const visitRevision=this.bumpVisit(p.visitId)
   return {fileId:p.fileId,file:this.metadata(row),revision:p.expectedRevision+1,responseRevision:p.expectedRevision+1,visitRevision,confirmed:false as const,detached:true as const}
  }).immediate()
 }

 inspect(payload:unknown){
  const p=inspectSchema.parse(payload)
  this.assertAccount();this.assertVisit(p.visitId,false)
  const row=this.linked(p),bytes=this.verifiedBytes(row),file=this.metadata(row)
  if(row.mime==='image/png'||row.mime==='image/jpeg')return {file,integrity:{ok:true as const},preview:{kind:'image' as const,dataUrl:`data:${row.mime};base64,${bytes.toString('base64')}`}}
  if(row.mime==='text/plain')return {file,integrity:{ok:true as const},preview:{kind:'text' as const,text:new TextDecoder('utf-8',{fatal:true}).decode(bytes).slice(0,16000),truncated:bytes.toString('utf8').length>16000}}
  return {file,integrity:{ok:true as const},preview:{kind:'metadata' as const}}
 }

 /** Synchronous, throws on any missing/unsafe/corrupt linked file; no partial success. */
 verifyVisit(visitId:unknown){
  const id=uuid.parse(visitId)
  return this.db.transaction(()=>{
   this.assertAccount();this.assertVisit(id,false);this.assertStorage()
   const rows=this.db.prepare('SELECT f.*,rf.purpose,rf.indicator_id FROM response_files rf JOIN files f ON f.id=rf.file_id WHERE rf.visit_id=? ORDER BY rf.indicator_id,f.id').all(id) as FileRow[]
   const files=rows.map(row=>{this.verifiedBytes(row);return {...this.metadata(row),integrity:{ok:true as const}}})
   return {visitId:id,ok:true as const,files}
  })()
 }

 /** Serialized with attach: do not reconcile another writer's live stage. */
 reconcileStaging(){
  return this.db.transaction(()=>{
   this.assertAccount();this.assertStorage()
   let removed=0
   for(const name of readdirSync(this.directory)){
    if(!STAGE_NAME.test(name))continue
    const path=join(this.directory,name),stat=lstatSync(path)
    if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1)continue
    if(this.db.prepare('SELECT id FROM files WHERE rel_path=?').get(`Bukti/${name}`))continue
    unlinkSync(path);removed++
   }
   if(removed)this.syncDirectory()
   return {removed,finalOrphansPreserved:true as const}
  }).immediate()
 }

 private assertAccount(){
  if(!this.accountId||![2,3,4].includes(Number(this.db.pragma('user_version',{simple:true}))))throw Error('EVIDENCE_SCHEMA_OR_ACCOUNT_INVALID')
  if((this.db.prepare('SELECT account_id FROM db_meta WHERE singleton=1').get() as {account_id:string}|undefined)?.account_id!==this.accountId)throw Error('ACCOUNT_MISMATCH')
 }
 private assertMutableRTL(id:string,revision:number){
  if(Number(this.db.pragma('user_version',{simple:true}))!==4)throw Error('EVIDENCE_RTL_SCHEMA_REQUIRED')
  const row=this.db.prepare('SELECT r.state,r.revision,s.archived FROM rtl r JOIN findings f ON f.id=r.finding_id JOIN visits v ON v.id=f.visit_id JOIN schools s ON s.id=v.school_id WHERE r.id=?').get(id) as {state:string;revision:number;archived:number}|undefined
  if(!row)throw Error('RTL_NOT_FOUND')
  if(row.state==='CLOSED')throw Error('RTL_CLOSED_IMMUTABLE')
  // Existing RTL remains monitorable for archived schools; creation is guarded by RTLService.
  if(row.revision!==revision)throw Error('STALE_RTL_REVISION')
 }
 private assertVisit(id:string,mutable:boolean){
  const row=this.db.prepare('SELECT v.state,s.archived FROM visits v JOIN schools s ON s.id=v.school_id WHERE v.id=?').get(id) as {state:string;archived:number}|undefined
  if(!row)throw Error('VISIT_NOT_FOUND')
  if(mutable&&row.state!=='DRAFT')throw Error('FINAL_VISIT_IMMUTABLE')
  if(mutable&&row.archived!==0)throw Error('SCHOOL_ARCHIVED')
 }
 private mutableResponse(p:Scope,revision:number){
  this.assertVisit(p.visitId,true)
  const row=this.db.prepare('SELECT in_scope,revision FROM responses WHERE visit_id=? AND indicator_id=?').get(p.visitId,p.indicatorId) as {in_scope:number;revision:number}|undefined
  if(!row)throw Error('RESPONSE_NOT_FOUND')
  if(row.in_scope!==1)throw Error('RESPONSE_OUT_OF_SCOPE')
  if(row.revision!==revision)throw Error('STALE_RESPONSE_REVISION')
  if(this.db.prepare('SELECT id FROM findings WHERE visit_id=? AND indicator_id=? LIMIT 1').get(p.visitId,p.indicatorId))throw Error('FINDING_REVIEW_REQUIRED: review linked findings before changing evidence')
 }
 /** v2 has no visit revision; retain its contract while participating in v3 optimistic locking. */
 private bumpVisit(visitId:string):number|null{
  const hasRevision=(this.db.prepare('PRAGMA table_info(visits)').all() as {name:string}[]).some(column=>column.name==='revision')
  if(!hasRevision)return null
  const row=this.db.prepare("UPDATE visits SET revision=revision+1 WHERE id=? AND state='DRAFT' RETURNING revision").get(visitId) as {revision:number}|undefined
  if(!row)throw Error('STALE_VISIT_REVISION')
  return row.revision
 }
 private resetResponse(p:Scope,revision:number){
  const result=this.db.prepare("UPDATE responses SET confirmed=0,confirmed_at=NULL,revision=revision+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE visit_id=? AND indicator_id=? AND revision=?").run(p.visitId,p.indicatorId,revision)
  if(result.changes!==1)throw Error('STALE_RESPONSE_REVISION')
 }
 private linked(p:Scope&{fileId:string}){
  const row=this.db.prepare('SELECT f.*,rf.purpose,rf.indicator_id FROM files f JOIN response_files rf ON rf.file_id=f.id WHERE rf.visit_id=? AND rf.indicator_id=? AND rf.file_id=?').get(p.visitId,p.indicatorId,p.fileId) as FileRow|undefined
  if(!row)throw Error('EVIDENCE_NOT_LINKED')
  return row
 }
 private metadata(row:FileRow){return {id:row.id,indicatorId:row.indicator_id,originalName:row.original_name,mime:row.mime,sizeBytes:row.size_bytes,sha256:row.sha256,createdAt:row.created_at,purpose:row.purpose}}
 private audit(p:Scope,event:string,detail:Record<string,unknown>){this.db.prepare("INSERT INTO audit_log(entity,entity_id,event,detail) VALUES('response',?,?,?)").run(`${p.visitId}/${p.indicatorId}`,event,JSON.stringify({accountId:this.accountId,visitId:p.visitId,indicatorId:p.indicatorId,...detail}))}
 private safeName(path:string){return basename(path).normalize('NFKC').replace(/[\x00-\x1f\x7f-\x9f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^[. ]+|[. ]+$/g,'').slice(0,180)||'evidence'}
 private assertDirectory(path:string){
  this.checkAncestors(path)
  if(!lstatSync(path).isDirectory()||realpathSync(path)!==resolve(path))throw Error('EVIDENCE_UNSAFE_DIRECTORY')
 }
 private checkAncestors(path:string){
  let current=resolve(path)
  for(;;){if(lstatSync(current).isSymbolicLink())throw Error('EVIDENCE_SYMLINK_REJECTED');const parent=dirname(current);if(parent===current)break;current=parent}
 }
 private assertStorage(){this.assertDirectory(this.root);this.assertDirectory(this.directory);if(dirname(this.directory)!==this.root||parse(this.directory).root!==parse(this.root).root)throw Error('EVIDENCE_UNSAFE_DIRECTORY')}
 private readRegular(path:string){
  this.checkAncestors(path)
  const before=lstatSync(path)
  if(!before.isFile()||before.isSymbolicLink())throw Error('EVIDENCE_NOT_REGULAR')
  const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0))
  try{
   const stat=fstatSync(fd)
   if(!stat.isFile()||stat.dev!==before.dev||stat.ino!==before.ino||stat.size<1||stat.size>MAX_BYTES)throw Error('EVIDENCE_SIZE_OR_SOURCE_INVALID')
   const buffer=Buffer.alloc(stat.size),extra=Buffer.alloc(1)
   let n=0;while(n<buffer.length){const count=readSync(fd,buffer,n,buffer.length-n,null);if(!count)throw Error('EVIDENCE_SOURCE_CHANGED');n+=count}
   const after=fstatSync(fd)
   if(readSync(fd,extra,0,1,null)!==0||after.size!==stat.size||after.mtimeMs!==stat.mtimeMs||after.ctimeMs!==stat.ctimeMs)throw Error('EVIDENCE_SOURCE_CHANGED')
   this.checkAncestors(path)
   const last=lstatSync(path)
   if(last.dev!==stat.dev||last.ino!==stat.ino)throw Error('EVIDENCE_SOURCE_CHANGED')
   return buffer
  }finally{closeSync(fd)}
 }
 private validateContent(bytes:Buffer,ext:keyof typeof TYPES){
  let valid=false
  if(ext==='png')valid=bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.readUInt32BE(8)===13&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.readUInt32BE(16)>0&&bytes.readUInt32BE(20)>0&&bytes.subarray(-12).equals(Buffer.from([0,0,0,0,73,69,78,68,174,66,96,130]))
  if(ext==='jpg')valid=bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[bytes.length-2]===255&&bytes[bytes.length-1]===217
  if(ext==='pdf'){
   const text=bytes.toString('latin1')
   // Reject active content/attachments, including PDF name #xx obfuscation.
   const decoded=text.replace(/#([0-9a-f]{2})/gi,(_,hex:string)=>String.fromCharCode(parseInt(hex,16)))
   valid=/^%PDF-1\.[0-7][\r\n]/.test(text)&&/%%EOF\s*$/.test(text)&&!/(?:\/(?:JavaScript|JS|Launch|EmbeddedFile|Filespec|RichMedia|OpenAction|AA|AcroForm|XFA|Encrypt)\b)/i.test(decoded)
  }
  if(ext==='txt'){
   try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    valid=!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(text)&&!/^\s*(?:#!|MZ|<\?xml|<!doctype\s+html|<html\b|<svg\b)/i.test(text)&&!/<\s*\/?\s*(?:html|script|svg|iframe|object|embed)\b/i.test(text)
   }catch{valid=false}
  }
  if(!valid)throw Error('EVIDENCE_HEADER_OR_CONTENT_REJECTED')
 }
 private verifiedBytes(row:FileRow){
  this.assertStorage()
  const parts=row.rel_path.split('/')
  if(parts.length!==2||parts[0]!=='Bukti'||!FILE_NAME.test(parts[1]))throw Error('EVIDENCE_UNSAFE_METADATA')
  const ext=extname(parts[1]).slice(1) as keyof typeof TYPES
  if(TYPES[ext]!==row.mime||!Number.isSafeInteger(row.size_bytes)||row.size_bytes<1||row.size_bytes>MAX_BYTES||!/^[0-9a-f]{64}$/.test(row.sha256))throw Error('EVIDENCE_UNSAFE_METADATA')
  let bytes:Buffer
  try{bytes=this.readRegular(join(this.directory,parts[1]))}catch{throw Error(`EVIDENCE_MISSING_OR_UNSAFE: ${row.id}`)}
  if(bytes.length!==row.size_bytes||createHash('sha256').update(bytes).digest('hex')!==row.sha256)throw Error(`EVIDENCE_INTEGRITY_FAILED: ${row.id}`)
  this.validateContent(bytes,ext)
  return bytes
 }
 private syncDirectory(){if(process.platform==='win32')return;const fd=openSync(this.directory,constants.O_RDONLY|(constants.O_DIRECTORY||0)|(constants.O_NOFOLLOW||0));try{fsyncSync(fd)}finally{closeSync(fd)}}
 private removeOwned(path:string){try{this.assertStorage();const stat=lstatSync(path);if(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1){unlinkSync(path);this.syncDirectory()}}catch{/* Preserve on ambiguity; startup only reconciles safe stage files. */}}
}
