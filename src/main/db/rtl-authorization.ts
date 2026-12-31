import Database from 'better-sqlite3'
import {createHash,randomUUID} from 'node:crypto'

// The capability lives in JS, not a SQL-readable table. A fresh connection has no
// function and therefore cannot execute the persistent authorization triggers.
// This also prevents arbitrary SQL on the configured connection minting a token
// outside the synchronous, transaction-scoped wrapper.
type Marker={rtlId:string;verificationId:string;snapshotJson:string;sha256:string;accountId:string}
const configured=new WeakSet<Database.Database>()
const active=new WeakMap<Database.Database,Marker>()
const canonical=(v:any):string=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')
const camel=(r:any):any=>r&&Object.fromEntries(Object.entries(r).map(([k,v])=>[k.replace(/_([a-z0-9])/g,(_,c:string)=>c.toUpperCase()),v]))
const equal=(a:any,b:any)=>canonical(a)===canonical(b)
const fail=(message:string):never=>{throw Error(message)}

export function configureRTLAuthorization(db:Database.Database):void{
 db.pragma('recursive_triggers=ON')
 if(configured.has(db))return
 db.function('rtl_closure_authorized',{deterministic:false},(rtlId,verificationId,snapshotJson,sha256,accountId)=>{
  const a=active.get(db)
  return a&&a.rtlId===rtlId&&a.verificationId===verificationId&&a.snapshotJson===snapshotJson&&a.sha256===sha256&&a.accountId===accountId?1:0
 })
 configured.add(db)
}

/** Marker and absence of a trusted origin must agree; ambiguity fails closed. */
export function isLegacyRTL(db:Database.Database,id:string):boolean{
 const r=db.prepare('SELECT state FROM rtl WHERE id=?').get(id) as any
 if(!r)return fail('RTL_NOT_FOUND')
 const legacy=db.prepare('SELECT * FROM rtl_legacy_v3 WHERE rtl_id=?').get(id) as any
 const origin=db.prepare('SELECT snapshot_json,sha256 FROM rtl_origins WHERE rtl_id=?').get(id) as any
 if(legacy){
  if(origin||legacy.source_disposition!=='UNRECONSTRUCTED_V3'||legacy.state_snapshot!==r.state)return fail('RTL_LEGACY_PROVENANCE_CONFLICT')
  return true
 }
 if(!origin)return fail('RTL_TRUSTED_ORIGIN_MISSING')
 if(hash(origin.snapshot_json)!==origin.sha256||canonical(JSON.parse(origin.snapshot_json))!==origin.snapshot_json)return fail('RTL_ORIGIN_INTEGRITY_FAILED')
 return false
}

/** Pure DB inspection: no capability, token, state, or history is mutated. */
export function validateRTLVerification(db:Database.Database,rtlId:string,verificationId:string):any{
 if(isLegacyRTL(db,rtlId))return fail('RTL_LEGACY_READ_ONLY')
 const r=db.prepare('SELECT * FROM rtl WHERE id=?').get(rtlId) as any
 if(r.state!=='REVIEW')return fail('RTL_REVIEW_REQUIRED')
 const v=db.prepare('SELECT * FROM rtl_valid_closure_verifications WHERE rtl_id=? AND id=?').get(rtlId,verificationId) as any
 if(!v)return fail('RTL_LATEST_SEMANTIC_VERIFICATION_REQUIRED')
 const targetRow=db.prepare('SELECT * FROM rtl_targets WHERE rtl_id=? AND revision=?').get(rtlId,r.target_revision) as any
 const t=JSON.parse(targetRow.target_json),a=JSON.parse(v.assessment_json)
 if(canonical(t)!==targetRow.target_json||t.definition!==r.target_definition||t.baselineValue!==r.baseline_value||t.value!==r.target_value||t.unit!==r.unit||targetRow.due_date!==r.due_date)return fail('RTL_TARGET_INTEGRITY_FAILED')
 for(const key of ['definition','baselineDescription','source','comparability','criteria'])if(typeof t[key]!=='string'||!t[key].trim())return fail('RTL_TARGET_INCOMPLETE')
 if(!['NUMERIC','QUALITATIVE'].includes(t.kind)||!['number','object'].includes(typeof t.baselineValue)||t.baselineValue!==null&&!Number.isFinite(t.baselineValue))return fail('RTL_TARGET_INCOMPLETE')
 for(const key of ['definition','source','unit','comparability','criteriaAssessment','reason','progressSequence'])if(!Object.hasOwn(a,key))return fail('RTL_ASSESSMENT_INCOMPLETE')
 for(const key of ['definition','source','unit','comparability'])if(a[key]!==t[key])return fail('RTL_COMPARABILITY_REQUIRED')
 for(const key of ['criteriaAssessment','reason'])if(typeof a[key]!=='string'||!a[key].trim())return fail('RTL_ASSESSMENT_INCOMPLETE')
 if(!Number.isSafeInteger(a.progressSequence)||a.progressSequence<=0)return fail('RTL_PROGRESS_REVERIFICATION_REQUIRED')
 if(t.kind==='NUMERIC'){
  if(typeof t.unit!=='string'||!t.unit.trim()||!Number.isFinite(t.value)||!Number.isFinite(v.actual_value)||!['MIN','MAX','EXACT','RANGE'].includes(t.direction))return fail('RTL_NUMERIC_NOT_ACHIEVED')
  if(t.direction==='RANGE'&&(!Number.isFinite(t.upperValue)||t.upperValue<t.value)||t.direction!=='RANGE'&&t.upperValue!==null)return fail('RTL_TARGET_INCOMPLETE')
  if(!(t.direction==='MIN'?v.actual_value>=t.value:t.direction==='MAX'?v.actual_value<=t.value:t.direction==='EXACT'?v.actual_value===t.value:v.actual_value>=t.value&&v.actual_value<=t.upperValue))return fail('RTL_NUMERIC_NOT_ACHIEVED')
 }else if(t.direction!==null||t.value!==null||t.upperValue!==null)return fail('RTL_TARGET_INCOMPLETE')
 return v
}

function validateSnapshot(db:Database.Database,rtlId:string,verificationId:string,json:string):Marker{
 const v=validateRTLVerification(db,rtlId,verificationId),s=JSON.parse(json)
 if(canonical(s)!==json)return fail('SNAPSHOT_CANONICAL_MISMATCH')
 const r=db.prepare('SELECT * FROM rtl WHERE id=?').get(rtlId) as any
 const accountId=(db.prepare('SELECT account_id FROM db_meta WHERE singleton=1').get() as any)?.account_id
 if(typeof accountId!=='string'||s.accountId!==accountId||s.id!==rtlId||s.state!=='CLOSED'||s.revision!==r.revision+1||s.targetRevision!==r.target_revision||s.legacy!==false||s.provenanceStatus!=='IMMUTABLE_V4'||s.closure!==null)return fail('RTL_CLOSURE_BINDING_INVALID')
 if(typeof s.closedAt!=='string'||!Number.isFinite(Date.parse(s.closedAt))||new Date(s.closedAt).toISOString()!==s.closedAt)return fail('RTL_CLOSURE_DATE_INVALID')
 for(const [k,value] of Object.entries(camel(r)))if(!['state','revision','closedAt'].includes(k)&&!equal(s[k],value))return fail('RTL_CLOSURE_ROW_MISMATCH')
 const origin=db.prepare('SELECT * FROM rtl_origins WHERE rtl_id=?').get(rtlId) as any
 if(!equal(s.origin,JSON.parse(origin.snapshot_json))||s.origin.accountId!==accountId)return fail('RTL_CLOSURE_ORIGIN_MISMATCH')
 const target=db.prepare('SELECT * FROM rtl_targets WHERE rtl_id=? AND revision=?').get(rtlId,r.target_revision) as any
 if(!equal(s.target,JSON.parse(target.target_json)))return fail('RTL_CLOSURE_TARGET_MISMATCH')
 const targets=(db.prepare('SELECT * FROM rtl_targets WHERE rtl_id=? ORDER BY revision').all(rtlId) as any[]).map(t=>({...camel(t),target:JSON.parse(t.target_json)}))
 const progress=db.prepare('SELECT rowid sequence,* FROM rtl_progress WHERE rtl_id=? ORDER BY progress_date,rowid').all(rtlId).map(camel)
 const verifications=(db.prepare('SELECT rowid sequence,* FROM rtl_verification WHERE rtl_id=? ORDER BY verified_date,rowid').all(rtlId) as any[]).map(row=>({...camel(row),assessment:row.assessment_json?JSON.parse(row.assessment_json):null}))
 const files=db.prepare('SELECT f.*,vf.verification_id,NULL progress_id FROM files f JOIN verification_files vf ON vf.file_id=f.id JOIN rtl_verification v ON v.id=vf.verification_id WHERE v.rtl_id=? UNION ALL SELECT f.*,NULL verification_id,pf.progress_id FROM files f JOIN progress_files pf ON pf.file_id=f.id JOIN rtl_progress p ON p.id=pf.progress_id WHERE p.rtl_id=? ORDER BY id').all(rtlId,rtlId).map(camel)
 const link=camel(db.prepare('SELECT * FROM rtl_links WHERE rtl_id=?').get(rtlId))||null
 if(!equal(s.targetRevisions,targets)||!equal(s.progress,progress)||!equal(s.verifications,verifications)||!equal(s.files,files)||!equal(s.link,link)||s.verifications.at(-1)?.id!==v.id)return fail('RTL_CLOSURE_WITNESS_MISMATCH')
 return {rtlId,verificationId,snapshotJson:json,sha256:hash(json),accountId}
}

/**
 * Synchronous only. The wrapper owns a transaction (or nested savepoint), mints an
 * append-only authorization, runs INSERT closure + UPDATE RTL, consumes once,
 * then revokes the in-memory capability. Any error rolls all three writes back.
 */
export function withRTLClosureAuthorization<T>(db:Database.Database,rtlId:string,verificationId:string,snapshotJson:string,fn:()=>T):T{
 configureRTLAuthorization(db)
 if(active.has(db))return fail('RTL_CLOSURE_AUTHORIZATION_REENTRANT')
 return db.transaction(()=>{
  const marker=validateSnapshot(db,rtlId,verificationId,snapshotJson),id=randomUUID()
  active.set(db,marker)
  try{
   db.prepare('INSERT INTO rtl_closure_authorizations(id,rtl_id,verification_id,snapshot_json,sha256,account_id,created_at) VALUES(?,?,?,?,?,?,?)').run(id,rtlId,verificationId,snapshotJson,marker.sha256,marker.accountId,new Date().toISOString())
   const result=fn()
   if(result&&typeof (result as any).then==='function')return fail('RTL_CLOSURE_CALLBACK_MUST_BE_SYNCHRONOUS')
   const row=db.prepare('SELECT r.state,c.snapshot_json,c.sha256,r.closed_at,r.revision FROM rtl r JOIN rtl_closures c ON c.rtl_id=r.id WHERE r.id=?').get(rtlId) as any
   const snapshot=JSON.parse(snapshotJson)
   if(row?.state!=='CLOSED'||row.snapshot_json!==snapshotJson||row.sha256!==marker.sha256||row.closed_at!==snapshot.closedAt||row.revision!==snapshot.revision)return fail('RTL_CLOSURE_NOT_COMMITTED')
   if(db.prepare('UPDATE rtl_closure_authorizations SET consumed=1 WHERE id=? AND consumed=0').run(id).changes!==1)return fail('RTL_CLOSURE_AUTHORIZATION_CONSUMED')
   return result
  }finally{active.delete(db)}
 }).immediate()
}

export function recordRTLRevisionEvent(db:Database.Database,kind:string,rtlId:string|null=null,findingId:string|null=null,eventKey:string=randomUUID()):number{
 db.prepare('INSERT INTO rtl_revision_events(event_key,rtl_id,finding_id,kind) VALUES(?,?,?,?)').run(eventKey,rtlId,findingId,kind)
 return getRTLRevision(db)
}
export function getRTLRevision(db:Database.Database):number{
 const n=Number((db.prepare('SELECT coalesce(max(seq),0) revision FROM rtl_revision_events').get() as any).revision)
 if(!Number.isSafeInteger(n)||n<0||n>=Number.MAX_SAFE_INTEGER-1)return fail('RTL_REVISION_EXHAUSTED')
 return n
}
