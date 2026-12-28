import {ipcMain,dialog,type BrowserWindow,type IpcMainInvokeEvent} from 'electron'
import {z} from 'zod'
import {SchoolsRepository} from '../db/repositories/schools'
import {SchoolsService,filterSchema} from '../services/schools'
import {previewSchoolsExcel,writeSchoolsExcel} from '../services/schools-excel'
import type Database from 'better-sqlite3'
export function registerSchools(db:Database.Database,window:BrowserWindow,guard:(event:IpcMainInvokeEvent)=>void){
 const service=new SchoolsService(new SchoolsRepository(db))
 const safe=(channel:string,fn:(payload:any)=>unknown)=>ipcMain.handle(channel,async(event,...args)=>{guard(event);if(args.length>1)throw Error('VALIDATION');try{return await fn(args[0])}catch(e){if(e instanceof z.ZodError)throw Error('VALIDATION: '+e.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));const message=e instanceof Error?e.message:'';if(/^(SCHOOL_IN_USE|DUPLICATE|NOT_FOUND|PREVIEW_EXPIRED|IMPORT_LIMIT|FILE_INVALID|FILE_TYPE|HEADER_INVALID|SHEET_EMPTY)/.test(message))throw Error(message);throw Error('OPERATION_FAILED: perubahan belum tersimpan atau berkas tidak dapat diproses')}})
 safe('schools:list',p=>service.repo.list(filterSchema.parse(p||{})))
 safe('schools:stats',p=>{z.undefined().parse(p);return service.repo.stats()})
 safe('schools:save',p=>service.save(p))
 safe('schools:archive',p=>service.archive(p))
 safe('schools:detail',p=>service.detail(p))
 safe('schools:previewImport',async(p)=>{z.undefined().parse(p);const r=await dialog.showOpenDialog(window,{title:'Impor Madrasah — XLSX lokal',properties:['openFile'],filters:[{name:'Excel XLSX',extensions:['xlsx']}]});if(r.canceled||!r.filePaths[0])return null;return previewSchoolsExcel(r.filePaths[0],service)})
 safe('schools:confirmImport',p=>service.confirm(p))
 safe('schools:template',async(p)=>{z.undefined().parse(p);const r=await dialog.showSaveDialog(window,{title:'Simpan template madrasah',defaultPath:'Template-Madrasah-SI-MANJA-2027.xlsx',filters:[{name:'Excel XLSX',extensions:['xlsx']}]});if(r.canceled||!r.filePath)return {canceled:true};await writeSchoolsExcel(r.filePath,[],true);return {canceled:false}})
 safe('schools:export',async(p)=>{z.undefined().parse(p);const r=await dialog.showSaveDialog(window,{title:'Ekspor daftar madrasah (semua, termasuk arsip)',defaultPath:'Madrasah-SI-MANJA-2027.xlsx',filters:[{name:'Excel XLSX',extensions:['xlsx']}]});if(r.canceled||!r.filePath)return {canceled:true};const schools=service.repo.list({archived:'all'});await writeSchoolsExcel(r.filePath,schools);return {canceled:false,count:schools.length}})
}
