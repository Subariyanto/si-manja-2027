import {randomUUID} from 'node:crypto'
import {z} from 'zod'
import type {School,SchoolInput,ImportPreview,ImportRow,ImportResult} from '../../shared/schools'
import {SchoolsRepository} from '../db/repositories/schools'
const optionalText=(max:number)=>z.union([z.string().trim().max(max),z.null()]).transform(v=>v===''?null:v)
const identity=(max:number)=>optionalText(max).refine(v=>v===null||/^\d+$/.test(v),'Identitas harus berupa digit teks')
export const schoolSchema=z.object({id:z.string().uuid().optional(),name:z.string().trim().min(1,'Nama wajib diisi').max(200),nsm:identity(30),npsn:identity(30),level:z.enum(['RA','MI','MTs','MA','MAK']),ownership:z.enum(['NEGERI','SWASTA']),principal:optionalText(200),address:optionalText(2000),contact:optionalText(100)}).strict()
export const filterSchema=z.object({search:z.string().trim().max(200).optional(),level:z.enum(['RA','MI','MTs','MA','MAK']).optional(),ownership:z.enum(['NEGERI','SWASTA']).optional(),archived:z.enum(['active','archived','all']).optional()}).strict()
export class SchoolsService {
 private pending=new Map<string,{created:number;preview:ImportPreview}>()
 constructor(public repo:SchoolsRepository){}
 save(payload:unknown):School{
  const data=schoolSchema.parse(payload)
  return this.repo.db.transaction(()=>{
   const old=data.id?this.repo.get(data.id):undefined
   if(data.id&&!old)throw Error('NOT_FOUND: madrasah tidak ditemukan')
   if(this.repo.duplicate(data,data.id))throw Error('DUPLICATE: NSM atau NPSN sudah digunakan, termasuk data arsip')
   const school:School={...data,id:data.id||randomUUID(),archived:old?.archived||0}
   if(old){const linked=this.repo.db.prepare('SELECT (SELECT count(*) FROM baseline WHERE school_id=?) + (SELECT count(*) FROM priorities WHERE school_id=?) + (SELECT count(*) FROM program_targets WHERE school_id=?) + (SELECT count(*) FROM visits WHERE school_id=?) n').get(old.id,old.id,old.id,old.id) as any;if(linked.n&&(['name','nsm','npsn','level','ownership','principal','address','contact'] as const).some(k=>old[k]!==school[k]))throw Error('SCHOOL_IN_USE: identitas sudah dirujuk; revisi histori belum didukung');this.repo.update(school);}else this.repo.insert(school)
   this.repo.audit(school.id,old?'UPDATE':'CREATE');return school
  })()
 }
 archive(payload:unknown){const {id,archived}=z.object({id:z.string().uuid(),archived:z.boolean()}).strict().parse(payload);this.repo.db.transaction(()=>{if(!this.repo.get(id))throw Error('NOT_FOUND');this.repo.archive(id,archived);this.repo.audit(id,archived?'ARCHIVE':'REACTIVATE')})()}
 detail(id:unknown){const key=z.string().uuid().parse(id),school=this.repo.get(key);if(!school)throw Error('NOT_FOUND');return {school,history:this.repo.history(key)}}
 preview(filename:string,raw:unknown[],rowNumbers?:number[]):ImportPreview{
  if(!raw.length||raw.length>5000)throw Error('IMPORT_LIMIT: berkas harus berisi 1–5000 baris')
  const nsms=new Set<string>(),npsns=new Set<string>();const rows:ImportRow[]=raw.map((v,index)=>{
   const p=schoolSchema.omit({id:true}).safeParse(v)
   if(!p.success)return {row:rowNumbers?.[index]??index+2,data:null,status:'invalid',messages:p.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`)}
   const d=p.data
   const duplicate=!!this.repo.duplicate(d)||(!!d.nsm&&nsms.has(d.nsm))||(!!d.npsn&&npsns.has(d.npsn))
   if(d.nsm)nsms.add(d.nsm);if(d.npsn)npsns.add(d.npsn)
   return {row:rowNumbers?.[index]??index+2,data:d,status:duplicate?'duplicate':'valid',messages:duplicate?['NSM/NPSN duplikat pada database atau berkas']:(!d.nsm||!d.npsn?['NSM/NPSN belum lengkap; tidak dibuat otomatis']:[])}
  })
  const preview:ImportPreview={token:randomUUID(),filename,rows,valid:rows.filter(r=>r.status==='valid').length,duplicate:rows.filter(r=>r.status==='duplicate').length,invalid:rows.filter(r=>r.status==='invalid').length}
  this.pending.clear();this.pending.set(preview.token,{created:Date.now(),preview});return preview
 }
 confirm(payload:unknown):ImportResult{
  const {token,confirmed}=z.object({token:z.string().uuid(),confirmed:z.literal(true)}).strict().parse(payload)
  if(!confirmed)throw Error('CONFIRMATION_REQUIRED')
  const item=this.pending.get(token);if(!item||Date.now()-item.created>15*60*1000)throw Error('PREVIEW_EXPIRED: lakukan pratinjau ulang')
  const result=this.repo.db.transaction(()=>{
   let success=0,duplicate=item.preview.duplicate
   for(const row of item.preview.rows){if(row.status!=='valid'||!row.data)continue;if(this.repo.duplicate(row.data)){duplicate++;continue}const s:School={...row.data,id:randomUUID(),archived:0};this.repo.insert(s);this.repo.audit(s.id,'IMPORT');success++}
   return {success,duplicate,failed:item.preview.invalid}
  })()
  this.pending.delete(token);return result
 }
}
