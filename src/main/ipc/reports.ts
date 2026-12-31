import {ipcMain,dialog,shell,type BrowserWindow} from 'electron'
import {z} from 'zod'
import {join,basename,isAbsolute,relative,resolve,sep} from 'node:path'
import {readFile,lstat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {reportBytes,inspectDestination,writeReport} from '../services/reports-export'
import type {ReportsService} from '../services/reports'
// Renderer supplies tokens and IDs only, never arbitrary paths, HTML or file contents.
export function registerReports(service:ReportsService,window:BrowserWindow,profileRoot:string,guard:(e:Electron.IpcMainInvokeEvent)=>void){
 ipcMain.handle('reports:options',(e,...args)=>{guard(e);if(args.length)throw Error('VALIDATION');return service.options()})
 ipcMain.handle('reports:preview',(e,...args)=>{guard(e);if(args.length!==1)throw Error('VALIDATION');return service.preview(args[0])})
 ipcMain.handle('reports:history',(e,...args)=>{guard(e);if(args.length)throw Error('VALIDATION');return service.history()})
 const schema=z.object({token:z.string().uuid(),format:z.enum(['PDF','XLSX']),landscape:z.boolean(),confirmed:z.literal(true)}).strict()
 ipcMain.handle('reports:exportFile',async(e,...args)=>{
  guard(e);if(args.length!==1)throw Error('VALIDATION');const p=schema.parse(args[0]);let model=service.resolvePreview(p.token)
  const safeName=`SI-MANJA-${model.kind}-SIMULASI-${new Date().toISOString().slice(0,10)}.${p.format.toLowerCase()}`
  const chosen=await dialog.showSaveDialog(window,{title:'Simpan laporan SIMULASI — file belum terenkripsi',defaultPath:join(profileRoot,'Laporan',safeName),filters:[{name:p.format,extensions:[p.format.toLowerCase()]}],properties:['showOverwriteConfirmation','createDirectory']})
  guard(e);if(chosen.canceled||!chosen.filePath)return {canceled:true,saved:false};if(!isAbsolute(chosen.filePath))throw Error('FILE_UNSAFE_PATH')
  const inside=relative(resolve(profileRoot),resolve(chosen.filePath));if(!inside.startsWith('..'+sep)&&inside!=='..'&&!isAbsolute(inside)&&!inside.startsWith('Laporan'+sep))throw Error('FILE_SOURCE_PROTECTED: pilih folder Laporan atau lokasi di luar profil')
  const destination=await inspectDestination(chosen.filePath,p.format)
  if(destination.exists){const answer=await dialog.showMessageBox(window,{type:'warning',buttons:['Batal','Timpa file'],defaultId:0,cancelId:0,title:'Konfirmasi penimpaan',message:`Timpa ${basename(chosen.filePath)}?`,detail:'File laporan lama akan diganti. Sumber SQLite dan snapshot tidak diubah.'});guard(e);if(answer.response!==1)return {canceled:true,saved:false}}
  model=service.resolvePreview(p.token);const bytes=await reportBytes(model,p.format,p.landscape)
  guard(e);service.resolvePreview(p.token)
  const result=await writeReport(chosen.filePath,p.format,bytes,destination)
  // Metadata success is recorded only after a real completed, hash-checked file write.
  try{const metadata=service.recordExport(p.token,{format:p.format,path:chosen.filePath,sha256:result.sha256,sizeBytes:result.size});return {canceled:false,saved:true,...result,...metadata}}catch{throw Error('EXPORT_METADATA_FAILED: file tersimpan tetapi metadata gagal; jangan anggap ekspor tercatat berhasil')}
 })
 ipcMain.handle('reports:openExport',async(e,...args)=>{guard(e);if(args.length!==1)throw Error('VALIDATION');const p=z.object({id:z.string().uuid(),target:z.enum(['file','folder'])}).strict().parse(args[0]);const file=service.exportedFile(p.id);await inspectDestination(file.path,file.format);const st=await lstat(file.path);if(!st.isFile()||st.isSymbolicLink())throw Error('FILE_UNSAFE_PATH');if(createHash('sha256').update(await readFile(file.path)).digest('hex')!==file.sha256)throw Error('FILE_INTEGRITY');guard(e);if(p.target==='folder'){shell.showItemInFolder(file.path);return {opened:true}}const error=await shell.openPath(file.path);if(error)throw Error('FILE_OPEN_FAILED');return {opened:true}})
}
