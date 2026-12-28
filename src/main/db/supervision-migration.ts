import Database from 'better-sqlite3'
import {createHash} from 'node:crypto'

/** Exact canonical migration bytes; v1/v2 identities remain unchanged. */
export const SUPERVISION_V3_SQL=`ALTER TABLE visits ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE visits ADD COLUMN direct_reason TEXT;
ALTER TABLE visits ADD COLUMN correction_reason TEXT;
ALTER TABLE responses ADD COLUMN evidence_need TEXT;
ALTER TABLE findings ADD COLUMN reason TEXT;
ALTER TABLE findings ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE visit_activities ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE contributions ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
CREATE TRIGGER response_extended_confirm_insert BEFORE INSERT ON responses WHEN NEW.confirmed=1 AND ((NEW.status='BB' AND length(trim(coalesce(NEW.evidence_need,'')))=0) OR (NEW.status='NUM' AND NEW.score=0 AND length(trim(coalesce(NEW.status_reason,'')))=0))
BEGIN SELECT RAISE(ABORT,'Reason/evidence need required'); END;
CREATE TRIGGER response_extended_confirm_update BEFORE UPDATE ON responses WHEN NEW.confirmed=1 AND ((NEW.status='BB' AND length(trim(coalesce(NEW.evidence_need,'')))=0) OR (NEW.status='NUM' AND NEW.score=0 AND length(trim(coalesce(NEW.status_reason,'')))=0))
BEGIN SELECT RAISE(ABORT,'Reason/evidence need required'); END;
CREATE TRIGGER response_need_reconfirm BEFORE UPDATE ON responses WHEN OLD.confirmed=1 AND NEW.confirmed=1 AND NEW.evidence_need IS NOT OLD.evidence_need
BEGIN SELECT RAISE(ABORT,'Reset confirmation and review'); END;
CREATE TRIGGER visit_revision_guard BEFORE UPDATE ON visits WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Stale visit revision'); END;
CREATE TRIGGER activity_revision_guard BEFORE UPDATE ON visit_activities WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Stale activity revision'); END;
CREATE TRIGGER contribution_revision_guard BEFORE UPDATE ON contributions WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Stale contribution revision'); END;
CREATE TRIGGER finding_revision_guard BEFORE UPDATE ON findings WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Stale finding revision'); END;`
export const SUPERVISION_V3_SHA256=createHash('sha256').update(SUPERVISION_V3_SQL).digest('hex')
export function migrateSupervisionV3(db:Database.Database){
 const version=Number(db.pragma('user_version',{simple:true}))
 const row=db.prepare('SELECT sha256 FROM schema_migrations WHERE version=3').get() as {sha256:string}|undefined
 if(version===3){if(row?.sha256!==SUPERVISION_V3_SHA256)throw Error('MIGRATION_HASH_MISMATCH: supervision v3');return false}
 if(version!==2)throw Error(`UNSUPPORTED_SCHEMA: expected v2, got v${version}`)
 if(row)throw Error('MIGRATION_STATE_INVALID: v3 record exists on v2 schema')
 db.transaction(()=>{db.exec(SUPERVISION_V3_SQL);db.prepare('INSERT INTO schema_migrations(version,sha256) VALUES(3,?)').run(SUPERVISION_V3_SHA256);db.pragma('user_version=3')}).immediate()
 return true
}
