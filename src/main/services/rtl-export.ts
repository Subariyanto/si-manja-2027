import {BrowserWindow} from 'electron'
import ExcelJS from 'exceljs'
import {writeFile,rename,unlink} from 'node:fs/promises'
import {dirname,join,extname} from 'node:path'
import {randomUUID} from 'node:crypto'
import {safeWrite} from './mapping-excel'
const esc=(s:unknown)=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
export function rtlDocument(rows:any[],evaluation:any,scope:any){
 const headers=['ID RTL','Madrasah sumber','Periode sumber','Temuan sumber','Tindakan','PIC','Target disepakati','Tenggat','Status tindakan','Hasil verifikasi terakhir']
 const labels:Record<string,string>={OPEN:'Belum mulai',IN_PROGRESS:'Dalam proses',REVIEW:'Menunggu verifikasi',CLOSED:'Selesai terverifikasi',TERCAPAI:'Tercapai',BELUM:'Belum tercapai',BELUM_TERUKUR:'Belum terukur'}
 const data=rows.map(r=>[r.id,r.schoolName??r.source?.school?.name,r.periodLabel??r.periodId??r.source?.period?.academicYear,r.findingId,r.actionText,r.owner,r.targetDefinition,r.dueDate,labels[r.state]||r.state,labels[r.latestVerification?.result??r.latestResult]||'Belum diverifikasi'])
 const at=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const note='SIMULASI — Rekap tindakan dari SQLite lokal. CLOSED bukan bukti peningkatan seluruh mutu madrasah atau sebab-akibat. Data tidak sebanding: Belum dapat dibandingkan. Ekspor lokal belum terenkripsi; tanpa tanda tangan fiktif.'
 const title='Rekap Tindak Lanjut dan Pratinjau Evaluasi'
 const html=`<!doctype html><html lang="id"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>SIMULASI — ${title}</title><style>@page{size:A4 landscape;margin:12mm}body{font:10px Arial;color:#14352d}h1{font-size:19px}table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:1px solid #b8cec6;padding:5px;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}th{background:#e4f4ec}thead{display:table-header-group}tr{break-inside:avoid}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><h1>${title}</h1><b>SIMULASI</b><p>Tanggal evaluasi/ekspor: ${esc(at)} (Asia/Jakarta). Sumber: snapshot supervisi Final SIMULASI dan perkembangan RTL SQLite akun aktif.</p><p>${esc(note)}</p><p>Lingkup: ${esc(JSON.stringify(scope))}</p><table><thead><tr>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.length?data.map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join(''):'<tr><td colspan="10">Belum ada RTL pada lingkup ini.</td></tr>'}</tbody></table><h2>Ringkasan faktual</h2><pre>${esc(JSON.stringify(evaluation,null,2))}</pre><p>Tingkat penyelesaian tindakan = CLOSED sah / RTL operasional dalam lingkup × 100; bukan persentase peningkatan mutu. Modul laporan lengkap merupakan Tahap 7 dan belum dikerjakan.</p></body></html>`
 return {headers,rows:data,title,note,at,scope:JSON.stringify(scope),html}
}
export async function exportRTLFile(path:string,format:'PDF'|'XLSX',doc:ReturnType<typeof rtlDocument>){
 if(format==='XLSX'){
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('RTL SIMULASI');ws.addRow([doc.title]);ws.addRow([doc.note]);ws.addRow(['Tanggal evaluasi Asia/Jakarta',doc.at]);ws.addRow(['Lingkup',doc.scope]);ws.addRow(doc.headers);doc.rows.forEach(r=>ws.addRow(r));ws.columns=doc.headers.map(()=>({width:27}));ws.eachRow(r=>{r.alignment={vertical:'top',wrapText:true}});await safeWrite(path,wb);return
 }
 if(extname(path).toLowerCase()!=='.pdf')throw Error('FILE_TYPE: gunakan .pdf')
 const win=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}})
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault())
 const temp=join(dirname(path),'.simanja-rtl-'+randomUUID()+'.pdf.tmp')
 try{await win.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(doc.html));const bytes=await win.webContents.printToPDF({landscape:true,pageSize:'A4',printBackground:true});await writeFile(temp,bytes,{flag:'wx',mode:0o600});await rename(temp,path)}catch(e){await unlink(temp).catch(()=>{});throw e}finally{win.destroy()}
}
