const {_electron:electron}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const crypto=require('node:crypto');
const Database=require('better-sqlite3');const ExcelJS=require('exceljs');
const repo=path.resolve(__dirname,'../..'),root=fs.mkdtempSync(path.join(os.tmpdir(),'simanja-schools-'));
const artifacts=path.join(repo,'artifacts'),verification=path.join(artifacts,'verification-stage2');fs.mkdirSync(verification,{recursive:true});
let app,page,info;const apps=[];const results=[];const log=[];
function record(name){results.push({name,status:'passed'});const line=`LULUS - ${name}`;log.push(line);console.log(line)}
async function scenario(name,fn){try{await fn();record(name)}catch(error){results.push({name,status:'failed',error:String(error&&error.stack||error)});throw error}}
async function launch(account='STAGE2-ROOT'){
 const a=await electron.launch({args:['--no-sandbox',repo],env:{...process.env,SIMANJA_TEST_MODE:'1',SIMANJA_TEST_ROOT:root,SIMANJA_TEST_ACCOUNT:account},timeout:30000});apps.push(a);
 const p=await a.firstWindow();await p.waitForFunction(()=>!!window.simanja?.schools);return {app:a,page:p,info:await p.evaluate(()=>window.simanja.info())};
}
async function close(a){const child=a.process();const exited=new Promise(resolve=>{if(child.exitCode!==null||child.signalCode!==null)return resolve();child.once('exit',resolve)});await a.close();await exited;apps.splice(apps.indexOf(a),1)}
const school=(x={})=>({name:'MI Integrasi',nsm:'001234567890',npsn:'00123456',level:'MI',ownership:'SWASTA',principal:'Siti Aminah',address:'Jl. Pendidikan 1',contact:'081200000001',...x});
async function api(fn,arg){return page.evaluate(async({fn,arg})=>arg===undefined?window.simanja.schools[fn]():window.simanja.schools[fn](arg),{fn,arg})}
async function rejects(fn,pattern){await assert.rejects(fn,e=>pattern.test(String(e)),`expected rejection ${pattern}`)}
const headers=['Nama madrasah/RA','NSM','NPSN','Jenjang','Status','Nama kepala madrasah','Alamat lengkap','Nomor telepon/kontak'];
async function workbook(file,rows){const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet('Madrasah Binaan');ws.addRow(headers);for(const row of rows)ws.addRow(row);await wb.xlsx.writeFile(file)}
async function dialogs({open,save}){await app.evaluate(({dialog},p)=>{if(p.open)dialog.showOpenDialog=async()=>({canceled:false,filePaths:[p.open]});if(p.save)dialog.showSaveDialog=async()=>({canceled:false,filePath:p.save})},{open,save})}
function uuid(){return crypto.randomUUID()}
(async()=>{
 ({app,page,info}=await launch());
 await scenario('Tambah dan edit menyimpan seluruh 8 field, null kosong, serta UUID',async()=>{
  const created=await api('save',school());assert.match(created.id,/^[0-9a-f-]{36}$/i);assert.deepEqual(Object.keys(created).sort(),['address','archived','contact','id','level','name','npsn','nsm','ownership','principal'].sort());
  const edited=await api('save',school({id:created.id,name:'MI Integrasi Edit',nsm:null,npsn:null,principal:null,address:null,contact:null,level:'MTs',ownership:'NEGERI'}));
  assert.equal(edited.name,'MI Integrasi Edit');for(const k of ['nsm','npsn','principal','address','contact'])assert.equal(edited[k],null);global.primary=edited;
 });
 await scenario('Validasi field wajib dan payload ketat menolak data cacat',async()=>{
  for(const bad of [school({name:''}),school({level:''}),school({ownership:''}),{...school(),extra:'attack'}])await rejects(()=>api('save',bad),/VALIDATION/i);
 });
 await scenario('NSM/NPSN duplikat ditolak termasuk milik madrasah arsip',async()=>{
  const a=await api('save',school({name:'RA Arsip',nsm:'000000000010',npsn:'00000010',level:'RA'}));await api('archive',{id:a.id,archived:true});
  await rejects(()=>api('save',school({name:'Duplikat NSM',nsm:a.nsm,npsn:'00000011'})),/DUPLICATE/);await rejects(()=>api('save',school({name:'Duplikat NPSN',nsm:'000000000011',npsn:a.npsn})),/DUPLICATE/);global.archived=a;
 });
 await scenario('Nol awal identitas dipertahankan sebagai teks',async()=>{
  const z=await api('save',school({name:'MI Nol',nsm:'000000000001',npsn:'00000001',contact:'00123'}));assert.equal(z.nsm,'000000000001');assert.equal(z.npsn,'00000001');assert.equal(z.contact,'00123');global.zero=z;
 });
 const validXlsx=path.join(root,'valid.xlsx');await workbook(validXlsx,[['MA Impor A','000000000101','00000101','MA','Negeri','Kepala A','Alamat A','0801'],['MAK Impor B','','','MAK','Swasta','','','']]);
 await scenario('Excel valid menghasilkan pratinjau lalu konfirmasi menyimpan baris valid',async()=>{
  await dialogs({open:validXlsx});const p=await api('previewImport');assert.equal(p.valid,2);assert.equal(p.duplicate,0);assert.equal(p.invalid,0);assert.equal(p.rows[0].data.nsm,'000000000101');
  const r=await api('confirmImport',{token:p.token,confirmed:true});assert.deepEqual(r,{success:2,duplicate:0,failed:0});global.validPreview=p;
 });
 const mixedXlsx=path.join(root,'mixed.xlsx');await workbook(mixedXlsx,[['Dupe DB','000000000101','00999991','MI','Swasta','','',''],['Dupe File','000000000201','00000201','MI','Swasta','','',''],['Dupe File 2','000000000201','00000202','MI','Swasta','','',''],['Bad Level','000000000202','00000203','SD','Swasta','','',''],['Numeric Identity',123456789,12345678,'MI','Swasta','','','']]);
 await scenario('Pratinjau impor menandai invalid, identitas numerik, serta duplikat database/intra-berkas',async()=>{
  await dialogs({open:mixedXlsx});const p=await api('previewImport');assert.equal(p.valid,1);assert.equal(p.duplicate,2);assert.equal(p.invalid,2);assert.deepEqual(p.rows.map(r=>r.status),['duplicate','valid','duplicate','invalid','invalid']);assert(p.rows[4].messages.some(x=>/nsm|npsn/i.test(x)));global.mixedPreview=p;
 });
 await scenario('Impor menolak tanpa konfirmasi/token palsu, menghitung hasil, dan rollback atomik',async()=>{
  const before=(await api('list',{archived:'all'})).length;await rejects(()=>api('confirmImport',{token:global.mixedPreview.token,confirmed:false}),/VALIDATION|CONFIRMATION_REQUIRED/);await rejects(()=>api('confirmImport',{token:uuid(),confirmed:true}),/PREVIEW_EXPIRED/);assert.equal((await api('list',{archived:'all'})).length,before);
  const mixedResult=await api('confirmImport',{token:global.mixedPreview.token,confirmed:true});assert.deepEqual(mixedResult,{success:1,duplicate:2,failed:2});assert.equal((await api('list',{archived:'all'})).length,before+1);
  const rollbackXlsx=path.join(root,'rollback.xlsx');await workbook(rollbackXlsx,[['Rollback Satu','000000000301','00000301','MI','Swasta','','',''],['Rollback Dua','000000000302','00000302','MI','Swasta','','','']]);await dialogs({open:rollbackXlsx});const rollbackPreview=await api('previewImport');assert.equal(rollbackPreview.valid,2);
  const db=new Database(info.dbPath);const schoolsBefore=db.prepare('SELECT count(*) n FROM schools').get().n,auditBefore=db.prepare('SELECT count(*) n FROM audit_log').get().n;db.exec("CREATE TRIGGER test_import_rollback BEFORE INSERT ON schools WHEN NEW.name='Rollback Dua' BEGIN SELECT RAISE(ABORT,'forced rollback'); END");db.close();
  await rejects(()=>api('confirmImport',{token:rollbackPreview.token,confirmed:true}),/OPERATION_FAILED/);const check=new Database(info.dbPath);assert.equal(check.prepare('SELECT count(*) n FROM schools').get().n,schoolsBefore);assert.equal(check.prepare('SELECT count(*) n FROM audit_log').get().n,auditBefore);check.exec('DROP TRIGGER test_import_rollback');check.close();
 });
 await scenario('Ekspor dan template XLSX dapat diparse dengan header persis',async()=>{
  const exp=path.join(root,'export.xlsx'),tpl=path.join(root,'template.xlsx'),expected=(await api('list',{archived:'all'})).length;await dialogs({save:exp});const er=await api('export');assert.equal(er.canceled,false);assert.equal(er.count,expected);await dialogs({save:tpl});assert.equal((await api('template')).canceled,false);
  for(const [f,isTemplate] of [[exp,false],[tpl,true]]){const wb=new ExcelJS.Workbook();await wb.xlsx.readFile(f);assert.deepEqual(wb.worksheets[0].getRow(1).values.slice(1),headers);if(isTemplate)assert(wb.getWorksheet('Petunjuk'));}
 });
 await scenario('Pencarian dan filter jenjang/status/arsip bekerja dan lolos ownership',async()=>{
  const search=await api('list',{search:'Impor A',archived:'all'});assert.equal(search.length,1);assert.equal(search[0].name,'MA Impor A');
  const negeri=await api('list',{level:'MA',ownership:'NEGERI',archived:'active'});assert(negeri.length>=1);assert(negeri.every(x=>x.level==='MA'&&x.ownership==='NEGERI'&&!x.archived));
  assert((await api('list',{archived:'archived'})).every(x=>x.archived===1));
 });
 await scenario('Arsip dan aktivasi kembali tidak menghapus madrasah',async()=>{
  await api('archive',{id:global.zero.id,archived:true});assert.equal((await api('detail',global.zero.id)).school.archived,1);await api('archive',{id:global.zero.id,archived:false});assert.equal((await api('detail',global.zero.id)).school.archived,0);
 });
 await scenario('Relasi visit/program terlindungi dan tetap ada setelah arsip',async()=>{
  const db=new Database(info.dbPath);const sid=global.primary.id,pid=uuid(),program=uuid(),target=uuid(),visit=uuid();const version=db.prepare('SELECT version_id FROM instrument_versions LIMIT 1').get().version_id;
  db.prepare("INSERT INTO periods(id,academic_year,semester,begin_date,end_date) VALUES(?,'2026/2027',1,'2026-07-01','2026-12-31')").run(pid);db.prepare("INSERT INTO programs(id,period_id,title) VALUES(?,?,?)").run(program,pid,'Program relasi');db.prepare("INSERT INTO program_targets(id,program_id,school_id,period_id,target_definition) VALUES(?,?,?,?,?)").run(target,program,sid,pid,'Target');db.prepare("INSERT INTO visits(id,school_id,period_id,version_id,visit_date,mode) VALUES(?,?,?,?,?,'LURING')").run(visit,sid,pid,version,'2026-10-01');db.close();
  await api('archive',{id:sid,archived:true});const detail=await api('detail',sid);assert.equal(detail.school.archived,1);assert.equal(detail.history.length,1);
  const check=new Database(info.dbPath);assert.equal(check.prepare('SELECT count(*) n FROM program_targets WHERE school_id=?').get(sid).n,1);assert.throws(()=>check.prepare('DELETE FROM schools WHERE id=?').run(sid),/FOREIGN KEY/);check.close();
 });
 await scenario('Data madrasah bertahan setelah restart Electron',async()=>{
  await close(app);({app,page,info}=await launch());const all=await api('list',{archived:'all'});assert(all.some(x=>x.id===global.primary.id&&x.archived===1));
 });
 await scenario('Akun berbeda terisolasi pada database berbeda',async()=>{
  const primaryInfo=info;await close(app);({app,page,info}=await launch('STAGE2-OTHER'));assert.notEqual(info.dbPath,primaryInfo.dbPath);assert.equal((await api('list',{archived:'all'})).length,0);await api('save',school({name:'MI Akun B',nsm:'000009999999',npsn:'09999999'}));assert.equal((await api('list',{archived:'all'})).length,1);await close(app);({app,page,info}=await launch());assert.equal(info.dbPath,primaryInfo.dbPath);
 });
 await scenario('Statistik API dan hitungan dashboard memakai jumlah aktif aktual',async()=>{
  const active=await api('list',{archived:'active'}),stats=await api('stats');assert.equal(stats.total,active.length);for(const level of ['RA','MI','MTs','MA','MAK'])assert.equal(stats[level],active.filter(x=>x.level===level).length);
  await page.getByRole('button',{name:'Beranda',exact:true}).click();assert.equal(Number(await page.getByTestId('dashboard-total').innerText()),stats.total);for(const level of ['RA','MI','MTs','MA','MAK'])assert.equal(Number(await page.getByTestId(`dashboard-${level}`).innerText()),stats[level]);
  await page.getByRole('button',{name:'Madrasah Binaan',exact:true}).click();await page.getByText('AKTIF TOTAL',{exact:true}).waitFor();const card=page.locator('.school-stats article').filter({hasText:'AKTIF TOTAL'});assert.equal(Number(await card.locator('strong').innerText()),stats.total);
 });
 await scenario('UI formulir, tabel, impor, dan screenshot Stage 2 berfungsi',async()=>{
  fs.mkdirSync(artifacts,{recursive:true});await page.screenshot({path:path.join(artifacts,'tahap2-madrasah.png'),fullPage:true});
  await page.getByRole('button',{name:/Tambah Madrasah/}).click();const dialog=page.getByRole('dialog',{name:'Tambah madrasah'});await dialog.getByLabel('Nama madrasah/RA').fill('RA UI Smoke');await dialog.locator('label').filter({hasText:/^NSM/}).locator('input').fill('000000009001');await dialog.locator('label').filter({hasText:/^NPSN/}).locator('input').fill('00009001');await dialog.getByLabel('Jenjang').selectOption('RA');await dialog.getByLabel('Status').selectOption('NEGERI');await dialog.getByLabel('Nama kepala madrasah').fill('Kepala UI');await dialog.getByLabel('Alamat lengkap').fill('Alamat UI');await dialog.getByLabel('Nomor telepon/kontak').fill('0800009001');await page.screenshot({path:path.join(artifacts,'tahap2-formulir.png'),fullPage:true});await dialog.getByRole('button',{name:'Simpan',exact:true}).click();await dialog.waitFor({state:'detached'});await page.getByText('RA UI Smoke',{exact:true}).waitFor();
  await dialogs({open:mixedXlsx});await page.getByRole('button',{name:'Impor Excel'}).click();const preview=page.getByRole('dialog',{name:'Pratinjau impor Excel'});await preview.getByText('Dupe DB',{exact:true}).waitFor();await page.screenshot({path:path.join(artifacts,'tahap2-impor.png'),fullPage:true});assert.equal(await preview.locator('tbody tr').count(),5);assert.equal(await preview.getByRole('button',{name:'Simpan hasil impor'}).isDisabled(),true);await preview.getByLabel('Saya menyetujui penyimpanan baris valid').check();if(Number(await preview.locator('.import-counts span').first().locator('b').innerText())>0)assert.equal(await preview.getByRole('button',{name:'Simpan hasil impor'}).isEnabled(),true);await preview.getByRole('button',{name:'Batal'}).click();
 });
 const output={stage:2,suite:'schools',total:results.length,passed:results.filter(x=>x.status==='passed').length,failed:results.filter(x=>x.status==='failed').length,dbPath:info.dbPath,tests:results};fs.writeFileSync(path.join(verification,'integration.json'),JSON.stringify(output,null,2));fs.writeFileSync(path.join(verification,'integration.log'),log.join('\n')+'\n');console.log(`TOTAL MADRASAH: ${output.passed}/${output.total} lulus`);
})().catch(e=>{console.error(e);const output={stage:2,suite:'schools',total:results.length,passed:results.filter(x=>x.status==='passed').length,failed:results.filter(x=>x.status==='failed').length,tests:results};fs.writeFileSync(path.join(verification,'integration.json'),JSON.stringify(output,null,2));fs.writeFileSync(path.join(verification,'integration.log'),log.concat('GAGAL - '+String(e&&e.stack||e)).join('\n')+'\n');process.exitCode=1}).finally(async()=>{for(const a of [...apps])await a.close().catch(()=>{})});
