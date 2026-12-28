import type Database from 'better-sqlite3'
import type {School,SchoolInput,SchoolFilter,SchoolStats} from '../../../shared/schools'
export class SchoolsRepository {
 constructor(public db:Database.Database){}
 list(f:SchoolFilter={}):School[]{
  const terms:string[]=[],args:unknown[]=[]
  if(f.archived!=='all'){terms.push('archived=?');args.push(f.archived==='archived'?1:0)}
  if(f.level){terms.push('level=?');args.push(f.level)}if(f.ownership){terms.push('ownership=?');args.push(f.ownership)}
  if(f.search){terms.push("(name LIKE ? ESCAPE '\\' OR nsm LIKE ? ESCAPE '\\' OR npsn LIKE ? ESCAPE '\\' OR principal LIKE ? ESCAPE '\\')");const s='%'+f.search.replace(/[\\%_]/g,'\\$&')+'%';args.push(s,s,s,s)}
  return this.db.prepare('SELECT * FROM schools'+(terms.length?' WHERE '+terms.join(' AND '):'')+' ORDER BY name COLLATE NOCASE,id').all(...args) as School[]
 }
 get(id:string){return this.db.prepare('SELECT * FROM schools WHERE id=?').get(id) as School|undefined}
 duplicate(data:SchoolInput,exclude?:string){return this.db.prepare('SELECT id FROM schools WHERE ((? IS NOT NULL AND nsm=?) OR (? IS NOT NULL AND npsn=?)) AND id<>?').get(data.nsm,data.nsm,data.npsn,data.npsn,exclude||'')}
 insert(s:School){this.db.prepare('INSERT INTO schools(id,name,nsm,npsn,level,ownership,principal,address,contact,archived) VALUES(@id,@name,@nsm,@npsn,@level,@ownership,@principal,@address,@contact,@archived)').run(s)}
 update(s:School){this.db.prepare('UPDATE schools SET name=@name,nsm=@nsm,npsn=@npsn,level=@level,ownership=@ownership,principal=@principal,address=@address,contact=@contact WHERE id=@id').run(s)}
 archive(id:string,value:boolean){this.db.prepare('UPDATE schools SET archived=? WHERE id=?').run(value?1:0,id)}
 stats():SchoolStats{const r:SchoolStats={total:0,RA:0,MI:0,MTs:0,MA:0,MAK:0};for(const row of this.db.prepare('SELECT level,count(*) n FROM schools WHERE archived=0 GROUP BY level').all() as {level:keyof Omit<SchoolStats,'total'>;n:number}[]){r[row.level]=row.n;r.total+=row.n}return r}
 history(id:string){return this.db.prepare('SELECT id,visit_date,mode,state FROM visits WHERE school_id=? ORDER BY visit_date DESC,id').all(id) as {id:string;visit_date:string;mode:string;state:string}[]}
 audit(id:string,event:string){this.db.prepare("INSERT INTO audit_log(entity,entity_id,event) VALUES('school',?,?)").run(id,event)}
}
