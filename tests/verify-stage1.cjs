// Reproducible local verification. Never deploys or opens legacy databases.
const fs=require('node:fs');const {spawnSync}=require('node:child_process');const path=require('node:path');
const dir='artifacts/verification-stage1';fs.mkdirSync(dir,{recursive:true});let results=[];
const commands=[['typecheck','npm',['run','typecheck']],['build','npm',['run','build']],['reference','npm',['run','test:reference']],['integration','xvfb-run',['-a','npm','run','test:integration']],['storage-scan','node',['tests/verify-storage.cjs']]];
for(const [name,cmd,args]of commands){const start=new Date().toISOString();const r=spawnSync(cmd,args,{encoding:'utf8',timeout:180000,maxBuffer:10*1024*1024});fs.writeFileSync(path.join(dir,name+'.log'),`COMMAND: ${cmd} ${args.join(' ')}\nSTART: ${start}\n${r.stdout||''}${r.stderr||''}\nEXIT_CODE: ${r.status}\n${r.error||''}\n`);results.push({name,command:[cmd,...args].join(' '),exitCode:r.status,success:r.status===0&&!r.error});console.log(name,'exit',r.status);}
fs.writeFileSync(path.join(dir,'commands.json'),JSON.stringify(results,null,2));if(results.some(r=>!r.success))process.exitCode=1;
