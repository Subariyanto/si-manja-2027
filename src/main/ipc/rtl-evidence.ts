import {dialog,type BrowserWindow} from 'electron'
import type {z} from 'zod'
import type {EvidenceFiles,StagedRTLFile} from '../services/evidence-files'

/**
 * Main-process helper, NOT a generic renderer-path IPC endpoint.
 * The caller supplies the strict domain creation schema (including reference
 * context), and a synchronous backend commit that creates and links the record.
 * Register it only behind the same sender guard as the rest of RTL IPC.
 */
export async function withNativeRTLEvidence<P extends {rtlId:string;expectedRevision:number},R>(
 event:Electron.IpcMainInvokeEvent,
 payload:unknown,
 schema:z.ZodType<P>,
 evidence:EvidenceFiles,
 window:BrowserWindow,
 guard:(event:Electron.IpcMainInvokeEvent)=>void,
 commit:(payload:P,file:StagedRTLFile)=>R
):Promise<{canceled:true}|{canceled:false;result:R}>{
 guard(event)
 const p=schema.parse(payload)
 const sender=event.sender,frame=event.senderFrame,url=frame?.url
 if(window.isDestroyed()||sender!==window.webContents||!frame||frame!==sender.mainFrame)throw Error('IPC_SENDER_REJECTED')
 const chosen=await dialog.showOpenDialog(window,{title:'Pilih lampiran RTL SIMULASI lokal (maksimum 10 MB)',properties:['openFile'],filters:[{name:'Bukti aman',extensions:['png','jpg','jpeg','pdf','txt']}]})
 // Recheck the ORIGINAL sender, not a newly fabricated event. A dialog may
 // outlive navigation, frame replacement, window close, or reference changes.
 guard(event)
 if(window.isDestroyed()||sender.isDestroyed()||sender!==window.webContents||frame!==sender.mainFrame||frame.url!==url)throw Error('IPC_SENDER_REJECTED')
 if(chosen.canceled||chosen.filePaths.length!==1)return {canceled:true}
 const result=evidence.stageRTL({rtlId:p.rtlId,expectedRevision:p.expectedRevision},chosen.filePaths[0],file=>commit(p,file))
 return {canceled:false,result}
}
