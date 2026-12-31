import {ipcMain,dialog,type BrowserWindow} from 'electron'
import {z} from 'zod'
import {extname} from 'node:path'
import {RTLService} from '../services/rtl'
import {rtlDocument,exportRTLFile} from '../services/rtl-export'
export function registerRTLExport(service:RTLService,window:BrowserWindow,guard:(event:Electron.IpcMainInvokeEvent)=>void){
 const scope=z.object({schoolId:z.string().uuid().optional(),periodId:z.string().uuid().optional(),state:z.enum(['OPEN','IN_PROGRESS','REVIEW','CLOSED']).optional(),overdueOnly:z.boolean().optional(),dueToday:z.boolean().optional(),urgency:z.enum(['MENDESAK','TINGGI','SEDANG','RENDAH']).optional(),search:z.string().trim().max(200).optional(),dueFrom:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),dueTo:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).strict()
 const schema=z.object({scope,format:z.enum(['PDF','XLSX']),confirmed:z.literal(true)}).strict()
 ipcMain.handle('rtl:exportSummary',async(event,...args)=>{
  guard(event);if(args.length!==1)throw Error('VALIDATION');const p=schema.parse(args[0]);const before=service.evaluation(p.scope);const rows=service.list(p.scope);const doc=rtlDocument(rows,before,p.scope)
  const chosen=await dialog.showSaveDialog(window,{title:'Simpan rekap RTL SIMULASI lokal — belum terenkripsi',defaultPath:'Rekap-RTL-SIMULASI.'+p.format.toLowerCase(),filters:[{name:p.format,extensions:[p.format.toLowerCase()]}]})
  guard(event);if(chosen.canceled||!chosen.filePath)return {canceled:true};if(extname(chosen.filePath).toLowerCase()!=='.'+p.format.toLowerCase())throw Error('FILE_TYPE')
  // Recheck account, scope and facts after native chooser. Never export a stale
  // result as if it were the latest SQLite state.
  const after=service.evaluation(p.scope);if(JSON.stringify(before)!==JSON.stringify(after))throw Error('STALE_EXPORT_RETRY')
  await exportRTLFile(chosen.filePath,p.format,doc);return {canceled:false,saved:true,simulation:true,encrypted:false,rows:rows.length}
 })
}
