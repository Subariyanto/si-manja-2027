import Database from 'better-sqlite3'
import {createHash} from 'node:crypto'

/** Canonical v2 migration text. Its exact bytes are the migration identity. */
export const PLANNING_V2_SQL=`ALTER TABLE programs ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1);
ALTER TABLE program_targets ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1);
ALTER TABLE program_targets ADD COLUMN direction TEXT CHECK(direction IS NULL OR direction IN ('INCREASE','DECREASE','MAINTAIN'));
ALTER TABLE program_targets ADD COLUMN due_date TEXT;
ALTER TABLE program_targets ADD COLUMN success_measure TEXT;
ALTER TABLE program_targets ADD COLUMN reference TEXT;
ALTER TABLE program_targets ADD COLUMN reason TEXT;
ALTER TABLE rpm ADD COLUMN revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1);
ALTER TABLE rpm ADD COLUMN objective TEXT;
ALTER TABLE rpm ADD COLUMN functions_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(functions_json));
ALTER TABLE rpm ADD COLUMN methods_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(methods_json));
ALTER TABLE rpm ADD COLUMN participants TEXT;
ALTER TABLE rpm ADD COLUMN expected_output TEXT;
ALTER TABLE rpm ADD COLUMN planned_evidence TEXT;
ALTER TABLE rpm ADD COLUMN schedule_reason TEXT;
CREATE UNIQUE INDEX program_targets_program_priority_uq ON program_targets(program_id,priority_id) WHERE priority_id IS NOT NULL;`
export const PLANNING_V2_SHA256=createHash('sha256').update(PLANNING_V2_SQL).digest('hex')

/** Upgrade v1 in one SQLite transaction. Re-entry validates rather than silently trusting v2. */
export function migratePlanningV2(db:Database.Database){
 const version=Number(db.pragma('user_version',{simple:true}))
 if(version===2){
  const row=db.prepare('SELECT sha256 FROM schema_migrations WHERE version=2').get() as {sha256:string}|undefined
  if(row?.sha256!==PLANNING_V2_SHA256)throw Error('MIGRATION_HASH_MISMATCH: planning v2')
  return false
 }
 if(version!==1)throw Error(`UNSUPPORTED_SCHEMA: expected v1, got v${version}`)
 const existing=db.prepare('SELECT sha256 FROM schema_migrations WHERE version=2').get() as {sha256:string}|undefined
 if(existing)throw Error('MIGRATION_STATE_INVALID: v2 record exists on v1 schema')
 db.transaction(()=>{
  db.exec(PLANNING_V2_SQL)
  db.prepare('INSERT INTO schema_migrations(version,sha256) VALUES(2,?)').run(PLANNING_V2_SHA256)
  db.pragma('user_version=2')
 })()
 return true
}
