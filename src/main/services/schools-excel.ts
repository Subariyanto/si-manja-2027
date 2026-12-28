import ExcelJS from 'exceljs'
import {Open as ZipOpen} from 'unzipper'
import {lstat,writeFile,rename,unlink} from 'node:fs/promises'
import {extname,basename,dirname,join} from 'node:path'
import {randomUUID} from 'node:crypto'
import type {SchoolsService} from './schools'
import type {School} from '../../shared/schools'
const columns=[['Nama madrasah/RA','name'],['NSM','nsm'],['NPSN','npsn'],['Jenjang','level'],['Status','ownership'],['Nama kepala madrasah','principal'],['Alamat lengkap','address'],['Nomor telepon/kontak','contact']] as const
export async function writeSchoolsExcel(path:string,schools:School[],template=false){
 if(extname(path).toLowerCase()!=='.xlsx')throw Error('FILE_TYPE: gunakan .xlsx')
 const wb=new ExcelJS.Workbook();wb.creator='SI-MANJA 2027';const sheet=wb.addWorksheet('Madrasah Binaan');sheet.columns=columns.map(([header,key])=>({header,key,width:key==='name'||key==='address'?36:24}))
 for(const s of schools)sheet.addRow({...s,ownership:s.ownership==='NEGERI'?'Negeri':'Swasta'})
 sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF047857'}};sheet.views=[{state:'frozen',ySplit:1}]
 for(const key of ['nsm','npsn','contact'])sheet.getColumn(key).numFmt='@'
 if(template){const help=wb.addWorksheet('Petunjuk');help.addRows([['SI-MANJA 2027 — template madrasah'],['Isi lembar Madrasah Binaan; hapus baris kosong.'],['Nama, Jenjang, Status wajib; NSM/NPSN boleh kosong.'],['Jenjang: RA, MI, MTs, MA, MAK. Status: Negeri atau Swasta.'],['NSM/NPSN disimpan sebagai teks. Jangan membuat nomor fiktif.'],['Maksimum 5000 baris; data duplikat tidak menimpa database.']]);help.getColumn(1).width=100}
 const bytes=await wb.xlsx.writeBuffer();const staging=join(dirname(path),'.simanja-'+randomUUID()+'.xlsx.tmp')
 try{await writeFile(staging,Buffer.from(bytes),{flag:'wx',mode:0o600});await rename(staging,path)}catch(e){await unlink(staging).catch(()=>{});throw e}
}
export async function previewSchoolsExcel(path:string,service:SchoolsService){
 const st=await lstat(path);if(!st.isFile()||st.isSymbolicLink()||st.size>10*1024*1024||extname(path).toLowerCase()!=='.xlsx')throw Error('FILE_INVALID: XLSX lokal maksimal 10 MB, bukan symlink')
 // Bound declared expanded archive size before parsing XML to reduce ZIP-bomb resource exhaustion.
 const archive=await ZipOpen.file(path);if(archive.files.length>300)throw Error('FILE_INVALID: terlalu banyak anggota arsip XLSX')
 let expanded=0;for(const f of archive.files){expanded+=f.uncompressedSize;if(f.uncompressedSize>20*1024*1024||expanded>40*1024*1024)throw Error('FILE_INVALID: ukuran isi XLSX terlalu besar')}
 const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(path);const sheet=wb.getWorksheet('Madrasah Binaan')||wb.worksheets[0];if(!sheet)throw Error('SHEET_EMPTY')
 if(sheet.rowCount>5001||sheet.columnCount>32)throw Error('IMPORT_LIMIT: maksimum 5000 baris /32 kolom')
 for(let i=0;i<columns.length;i++)if(String(sheet.getRow(1).getCell(i+1).value||'').trim()!==columns[i][0])throw Error('HEADER_INVALID: gunakan template SI-MANJA')
 const raw:unknown[]=[],rowNumbers:number[]=[]
 for(let n=2;n<=sheet.rowCount;n++){
  const row=sheet.getRow(n);if(!row.values||row.actualCellCount===0)continue
  const data:Record<string,unknown>={}
  for(let c=0;c<columns.length;c++){
   const key=columns[c][1],v=row.getCell(c+1).value
   // Reject formulas, hyperlinks, rich text and numeric identity values rather than invent lost leading zeroes.
   if(v!==null&&v!==undefined&&typeof v!=='string'&&!(typeof v==='number'&&!['nsm','npsn','contact'].includes(key))){data[key]={invalidCell:true};continue}
   const str=v==null?'':String(v).trim();data[key]=['name','level','ownership'].includes(key)?str:(str||null)
  }
  if(typeof data.ownership==='string')data.ownership=data.ownership.toUpperCase()
  if(typeof data.level==='string'){const x=data.level.toUpperCase();data.level=x==='MTS'?'MTs':x}
  raw.push(data);rowNumbers.push(n)
 }
 return service.preview(basename(path),raw,rowNumbers)
}
