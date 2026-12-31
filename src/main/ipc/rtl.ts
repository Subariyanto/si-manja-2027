import {ipcMain,type BrowserWindow} from 'electron'
import type {EvidenceFiles} from '../services/evidence-files'
import {withNativeRTLEvidence} from './rtl-evidence'
import {z} from 'zod'
import type {RTLService} from '../services/rtl'
/** Files are registered separately by EvidenceFiles; sender guard runs on every invocation. */
export function registerRTL(service:RTLService,window:BrowserWindow,guard:(event:Electron.IpcMainInvokeEvent)=>void,evidence?:EvidenceFiles){
 const methods=['list','detail','sources','create','dispose','progress','changeState','revise','verify','close','evaluation','exportSnapshot'] as const
 for(const method of methods)ipcMain.handle('rtl:'+method,async(event,...args)=>{guard(event);if(args.length>1)throw Error('VALIDATION');try{return (service[method] as (payload:unknown)=>unknown).call(service,args[0])}catch(e){if(e instanceof z.ZodError)throw Error('VALIDATION: '+e.issues.map(i=>i.path.join('.')+': '+i.message).join('; '));const m=e instanceof Error?e.message:'';if(/^(RTL_|STALE_|VALIDATION|ACCOUNT_|SNAPSHOT_|SIMULATION_|FINDING_|FINAL_|MASTER_|SCHOOL_|DATE_|DUPLICATE_|FILE_)/.test(m))throw Error(m);throw Error('OPERATION_FAILED: perubahan belum tersimpan; periksa berkas bukti, kapasitas disk, atau database sibuk')}})
 if(evidence){const schema=z.object({rtlId:z.string().uuid(),expectedRevision:z.number().int().nonnegative(),entry:z.record(z.string(),z.unknown())}).strict();for(const kind of ['progress','verify'] as const)for(const channel of [kind==='progress'?'attachProgress':'attachVerification',kind+'WithFile'])ipcMain.handle('rtl:'+channel,async(event,payload)=>withNativeRTLEvidence(event,payload,schema,evidence,window,guard,(p,file)=>{if(p.entry.rtlId!==undefined||p.entry.expectedRevision!==undefined)throw Error('VALIDATION');return service[kind]({...p.entry,rtlId:p.rtlId,expectedRevision:p.expectedRevision},file)}))}
}
export const registerRtl=registerRTL
