import { app,BrowserWindow,ipcMain,session,dialog } from 'electron'
import { join } from 'node:path'
import {pathToFileURL} from 'node:url'
import { z } from 'zod'
import {registerSchools} from './ipc/schools'
import {registerSupervision} from './ipc/supervision'
import {registerRTL} from './ipc/rtl'
import {registerRTLExport} from './ipc/rtl-export'
import {RTLService} from './services/rtl'
import {ReportsService} from './services/reports'
import {registerReports} from './ipc/reports'
import {SupervisionService} from './services/supervision'
import {EvidenceFiles} from './services/evidence-files'
import {registerPlanning} from './ipc/planning'
import {PlanningService} from './services/planning'
import {registerMapping} from './ipc/mapping'
import {MappingRepository} from './db/repositories/mapping'
import {MappingService} from './services/mapping'
import {openProfile,SIMULATION_ACCOUNT} from './db/profile'

app.setName('SI-MANJA 2027')
let profile:ReturnType<typeof openProfile>|undefined
let window:BrowserWindow|undefined
const testMode=process.env.SIMANJA_TEST_MODE==='1'&&!app.isPackaged
const accountId=testMode?(process.env.SIMANJA_TEST_ACCOUNT||SIMULATION_ACCOUNT):SIMULATION_ACCOUNT
const localBase=process.platform==='win32'?join(process.env.LOCALAPPDATA||app.getPath('appData'),'SI-MANJA'):join(app.getPath('appData'),'SI-MANJA')
const base=testMode&&process.env.SIMANJA_TEST_ROOT?process.env.SIMANJA_TEST_ROOT:localBase
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(async()=>{
 // No remote API, telemetry, updates or remote assets are enabled in Stage 1.
 session.defaultSession.setPermissionRequestHandler((_wc,_perm,callback)=>callback(false))
 session.defaultSession.setPermissionCheckHandler(()=>false)
 session.defaultSession.webRequest.onBeforeRequest((details,callback)=>{
  const devOrigin=!app.isPackaged&&process.env.ELECTRON_RENDERER_URL?new URL(process.env.ELECTRON_RENDERER_URL).origin:null
  let allowed=details.url.startsWith('file:')||details.url.startsWith('data:')||details.url.startsWith('devtools:')
  try { if(devOrigin && new URL(details.url).origin===devOrigin)allowed=true }catch{}
  callback({cancel:!allowed})
 })
 try {
  const reference=app.isPackaged?join(process.resourcesPath,'reference'):join(app.getAppPath(),'resources/reference')
  profile=openProfile(base,accountId,reference)
  window=new BrowserWindow({width:1440,height:960,minWidth:1000,minHeight:720,show:false,backgroundColor:'#f6f9f7',title:'SI-MANJA 2027 · Fondasi',autoHideMenuBar:true,webPreferences:{preload:join(__dirname,'../preload/index.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,webSecurity:true}})
  const devUrl=process.env.ELECTRON_RENDERER_URL
  const rendererFile=join(__dirname,'../renderer/index.html')
  const expectedUrl=devUrl||pathToFileURL(rendererFile).href
  function guard(event:Electron.IpcMainInvokeEvent){if(event.sender!==window?.webContents||event.senderFrame!==window.webContents.mainFrame||event.senderFrame.url.split('#')[0]!==expectedUrl.split('#')[0])throw Error('IPC_SENDER_REJECTED')}
  registerSchools(profile.db,window,guard)
  registerMapping(profile.db,new MappingRepository(profile.db),new MappingService(new MappingRepository(profile.db),profile.master),window,guard)
  registerPlanning(profile.db,new PlanningService(profile.db),window,guard)
  const evidence=new EvidenceFiles(profile.db,profile.profileRoot,accountId)
  const supervision=new SupervisionService(profile.db,accountId,profile.profileRoot)
  supervision.setEvidenceVerifier((_files,visitId)=>{evidence.verifyVisit(visitId)})
  registerSupervision(supervision,evidence,window,guard)
  const rtl=new RTLService(profile.db,accountId,profile.profileRoot)
  rtl.setFileVerifier(files=>{evidence.verifyFileIds(files.map(f=>f.id))})
  registerRTL(rtl,window,guard,evidence)
  registerRTLExport(rtl,window,guard)
  registerReports(new ReportsService(profile.db,accountId,profile.profileRoot,supervision,rtl),window,profile.profileRoot,guard)
  let closeApproved=false,closeFlushing=false
  window.on('close',event=>{
   if(closeApproved)return
   event.preventDefault();if(closeFlushing)return;closeFlushing=true
   void window!.webContents.executeJavaScript('(async()=>{if(typeof window.simanjaSupervisionFlush===\"function\"&&!await window.simanjaSupervisionFlush())return false;if(typeof window.simanjaRTLFlush===\"function\"&&!await window.simanjaRTLFlush())return false;return true})()').then(ok=>{if(ok){closeApproved=true;window?.close()}else if(!testMode)dialog.showErrorBox('Belum tersimpan','Perubahan belum berhasil disimpan. Coba lagi atau batalkan perubahan secara eksplisit sebelum keluar.')}).catch(()=>{if(!testMode)dialog.showErrorBox('Gagal memeriksa penyimpanan','Jendela tetap terbuka agar perubahan tidak hilang.')}).finally(()=>{closeFlushing=false})
  })
  ipcMain.handle('app:info',(event,...args)=>{guard(event);if(args.length)throw Error('VALIDATION');return profile!.info()})
  ipcMain.handle('simulation:saveProfile',(event,payload)=>{
   guard(event)
   const parsed=z.object({name:z.string().trim().min(2).max(100)}).strict().safeParse(payload)
   if(!parsed.success)throw Error('VALIDATION: nama simulasi 2–100 karakter')
   try {profile!.saveProfile(parsed.data.name)}catch {throw Error('SAVE_FAILED: perubahan belum tersimpan')}
  })
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',(event,url)=>{if(url.split('#')[0]!==expectedUrl.split('#')[0])event.preventDefault()})
  window.once('ready-to-show',()=>window?.show())
  if(devUrl)await window.loadURL(devUrl);else await window.loadFile(rendererFile)
 }catch(e){console.error('Fondasi tidak dapat dibuka:',e instanceof Error?e.message:'STARTUP_FAILED');if(!testMode)dialog.showErrorBox('Database tidak dapat dibuka','Data lama tidak diganti. Periksa izin atau minta pemulihan. '+(e instanceof Error?e.message:''));app.exit(1)}
})
app.on('window-all-closed',()=>app.quit())
app.on('before-quit',()=>profile?.close())
