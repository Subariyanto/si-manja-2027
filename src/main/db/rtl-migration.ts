import Database from 'better-sqlite3'
import {createHash} from 'node:crypto'
import {SUPERVISION_V3_SHA256} from './supervision-migration'

const replacementGuard=(table:string,keys:string[][])=>`CREATE TRIGGER ${table}_v4_no_replace BEFORE INSERT ON ${table} WHEN ${keys.map(group=>`EXISTS(SELECT 1 FROM ${table} WHERE ${group.map(key=>`${key}=NEW.${key}`).join(' AND ')})`).join(' OR ')} BEGIN SELECT RAISE(ABORT,'RTL replacement forbidden'); END;`
const validDate=(value:string)=>`(typeof(${value})='text' AND ${value} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(${value},'+0 days') IS ${value} AND ${value}<=date('now','+7 hours'))`

const immutable=(table:string)=>`CREATE TRIGGER ${table}_v4_no_update BEFORE UPDATE ON ${table} BEGIN SELECT RAISE(ABORT,'RTL append only'); END;
CREATE TRIGGER ${table}_v4_no_delete BEFORE DELETE ON ${table} BEGIN SELECT RAISE(ABORT,'RTL append only'); END;`
/** Shared SQL predicate: NULL never counts as a valid witness. Historical v3 rows are excluded. */
const RTL_HARDENING_SQL=`
CREATE TABLE rtl_legacy_v3(rtl_id TEXT PRIMARY KEY REFERENCES rtl(id),source_disposition TEXT NOT NULL CHECK(source_disposition='UNRECONSTRUCTED_V3'),state_snapshot TEXT NOT NULL,reason TEXT NOT NULL CHECK(length(trim(reason))>0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
INSERT INTO rtl_legacy_v3(rtl_id,source_disposition,state_snapshot,reason) SELECT id,'UNRECONSTRUCTED_V3',state,'Historical v3: origin, structured target and closure not reconstructed' FROM rtl WHERE NOT EXISTS(SELECT 1 FROM rtl_origins WHERE rtl_id=rtl.id);
CREATE TABLE rtl_revision_events(seq INTEGER PRIMARY KEY AUTOINCREMENT,event_key TEXT NOT NULL UNIQUE,rtl_id TEXT REFERENCES rtl(id),finding_id TEXT REFERENCES findings(id),kind TEXT NOT NULL CHECK(length(trim(kind))>0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX rtl_revision_events_rtl_idx ON rtl_revision_events(rtl_id,seq);
CREATE INDEX rtl_revision_events_finding_idx ON rtl_revision_events(finding_id,seq);

-- Domain revision for evaluation optimistic concurrency: every contributor mutation must advance it,
-- including direct SQL changes that bypass service audit. Events are append-only and carry random keys.
CREATE TRIGGER rtl_rev_rtl_i AFTER INSERT ON rtl BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.id,NEW.finding_id,'RTL_INSERT'); END;
CREATE TRIGGER rtl_rev_rtl_u AFTER UPDATE ON rtl BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.id,NEW.finding_id,'RTL_UPDATE'); END;
CREATE TRIGGER rtl_rev_origin_i AFTER INSERT ON rtl_origins BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'ORIGIN_INSERT'); END;
CREATE TRIGGER rtl_rev_target_i AFTER INSERT ON rtl_targets BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'TARGET_INSERT'); END;
CREATE TRIGGER rtl_rev_disposition_i AFTER INSERT ON rtl_dispositions BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,NEW.finding_id,'DISPOSITION_INSERT'); END;
CREATE TRIGGER rtl_rev_link_i AFTER INSERT ON rtl_links BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'LINK_INSERT'); END;
CREATE TRIGGER rtl_rev_closure_i AFTER INSERT ON rtl_closures BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'CLOSURE_INSERT'); END;
CREATE TRIGGER rtl_rev_progress_i AFTER INSERT ON rtl_progress BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'PROGRESS_INSERT'); END;
CREATE TRIGGER rtl_rev_verification_i AFTER INSERT ON rtl_verification BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,'VERIFICATION_INSERT'); END;
CREATE TRIGGER rtl_rev_progress_file_i AFTER INSERT ON progress_files BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) SELECT lower(hex(randomblob(16))),rtl_id,'PROGRESS_FILE_INSERT' FROM rtl_progress WHERE id=NEW.progress_id; END;
CREATE TRIGGER rtl_rev_verification_file_i AFTER INSERT ON verification_files BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,kind) SELECT lower(hex(randomblob(16))),rtl_id,'VERIFICATION_FILE_INSERT' FROM rtl_verification WHERE id=NEW.verification_id; END;
CREATE TRIGGER rtl_rev_eval_i AFTER INSERT ON rtl_evaluation_snapshots BEGIN INSERT INTO rtl_revision_events(event_key,kind) VALUES(lower(hex(randomblob(16))),'EVALUATION_SNAPSHOT_INSERT'); END;
CREATE TRIGGER rtl_rev_candidate_i AFTER INSERT ON rtl_cycle_candidates BEGIN INSERT INTO rtl_revision_events(event_key,rtl_id,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.rtl_id,NEW.finding_id,'CANDIDATE_INSERT'); END;
CREATE TRIGGER rtl_rev_file_i AFTER INSERT ON files BEGIN INSERT INTO rtl_revision_events(event_key,kind) VALUES(lower(hex(randomblob(16))),'FILE_INSERT'); END;
CREATE TRIGGER rtl_rev_source_response_u AFTER UPDATE ON responses BEGIN INSERT INTO rtl_revision_events(event_key,finding_id,kind) SELECT lower(hex(randomblob(16))),f.id,'SOURCE_RESPONSE_UPDATE' FROM findings f WHERE f.visit_id=NEW.visit_id AND f.indicator_id=NEW.indicator_id; END;
CREATE TRIGGER rtl_rev_source_finding_i AFTER INSERT ON findings BEGIN INSERT INTO rtl_revision_events(event_key,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.id,'SOURCE_FINDING_INSERT'); END;
CREATE TRIGGER rtl_rev_source_finding_u AFTER UPDATE ON findings BEGIN INSERT INTO rtl_revision_events(event_key,finding_id,kind) VALUES(lower(hex(randomblob(16))),NEW.id,'SOURCE_FINDING_UPDATE'); END;
CREATE TABLE rtl_closure_authorizations(id TEXT PRIMARY KEY,rtl_id TEXT NOT NULL REFERENCES rtl(id),verification_id TEXT NOT NULL REFERENCES rtl_verification(id),snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),sha256 TEXT NOT NULL CHECK(length(sha256)=64),account_id TEXT NOT NULL,created_at TEXT NOT NULL,consumed INTEGER NOT NULL DEFAULT 0 CHECK(consumed IN (0,1)));
CREATE UNIQUE INDEX rtl_closure_authorizations_rtl_idx ON rtl_closure_authorizations(rtl_id);
CREATE INDEX rtl_progress_sequence_idx ON rtl_progress(rtl_id,progress_date);
CREATE INDEX rtl_verification_latest_idx ON rtl_verification(rtl_id,verified_date);
${['rtl_legacy_v3','rtl_revision_events'].map(immutable).join('\n')}
${Object.entries({rtl:[['id']],rtl_origins:[['rtl_id']],rtl_targets:[['rtl_id','revision']],rtl_dispositions:[['seq'],['id']],rtl_links:[['rtl_id']],rtl_closures:[['rtl_id']],rtl_evaluation_snapshots:[['seq'],['id']],rtl_cycle_candidates:[['id']],rtl_progress:[['id']],rtl_verification:[['id']],progress_files:[['progress_id','file_id']],verification_files:[['verification_id','file_id']],files:[['id'],['rel_path']],rtl_legacy_v3:[['rtl_id']],rtl_revision_events:[['seq'],['event_key']],rtl_closure_authorizations:[['id'],['rtl_id']]}).map(([t,k])=>replacementGuard(t,k)).join('\n')}
CREATE TRIGGER rtl_legacy_v4_no_insert BEFORE INSERT ON rtl_legacy_v3 BEGIN SELECT RAISE(ABORT,'Legacy markers are migration-only'); END;
CREATE TRIGGER rtl_legacy_v4_lock BEFORE UPDATE ON rtl WHEN EXISTS(SELECT 1 FROM rtl_legacy_v3 WHERE rtl_id=OLD.id) BEGIN SELECT RAISE(ABORT,'RTL legacy read only'); END;
${['rtl_origins','rtl_targets','rtl_links','rtl_closures','rtl_progress','rtl_verification','rtl_dispositions','rtl_cycle_candidates'].map(t=>`CREATE TRIGGER ${t}_v4_legacy_guard BEFORE INSERT ON ${t} WHEN EXISTS(SELECT 1 FROM rtl_legacy_v3 WHERE rtl_id=NEW.rtl_id) BEGIN SELECT RAISE(ABORT,'RTL legacy read only'); END;`).join('\n')}
${[['verification_files','rtl_verification','verification_id'],['progress_files','rtl_progress','progress_id']].map(([t,parent,key])=>`CREATE TRIGGER ${t}_v4_legacy_guard BEFORE INSERT ON ${t} WHEN EXISTS(SELECT 1 FROM ${parent} p JOIN rtl_legacy_v3 l ON l.rtl_id=p.rtl_id WHERE p.id=NEW.${key}) BEGIN SELECT RAISE(ABORT,'RTL legacy read only'); END;`).join('\n')}
CREATE VIEW rtl_valid_closure_verifications AS SELECT v.*,v.rowid AS verification_sequence FROM rtl_verification v JOIN rtl r ON r.id=v.rtl_id JOIN rtl_targets t ON t.rtl_id=r.id AND t.revision=r.target_revision JOIN rtl_origins o ON o.rtl_id=r.id
WHERE NOT EXISTS(SELECT 1 FROM rtl_legacy_v3 WHERE rtl_id=r.id)
AND v.rowid=(SELECT rowid FROM rtl_verification WHERE rtl_id=r.id ORDER BY verified_date DESC,rowid DESC LIMIT 1)
AND v.verified=1 AND v.result='TERCAPAI' AND v.target_revision=r.target_revision
AND t.due_date=r.due_date AND json_extract(t.target_json,'$.definition')=r.target_definition AND json_extract(t.target_json,'$.baselineValue') IS r.baseline_value AND json_extract(t.target_json,'$.value') IS r.target_value AND json_extract(t.target_json,'$.unit') IS r.unit
AND json_type(t.target_json,'$.definition')='text' AND length(trim(json_extract(t.target_json,'$.definition')))>0 AND json_type(t.target_json,'$.source')='text' AND length(trim(json_extract(t.target_json,'$.source')))>0 AND json_type(t.target_json,'$.criteria')='text' AND length(trim(json_extract(t.target_json,'$.criteria')))>0
AND ${validDate('v.verified_date')} AND v.verified_date>=json_extract(o.snapshot_json,'$.visit.visitDate')
AND v.verified_date>=date(json_extract(o.snapshot_json,'$.action.createdAt'),'+7 hours')
AND NOT EXISTS(SELECT 1 FROM rtl_progress p WHERE p.rtl_id=r.id AND (NOT ${validDate('p.progress_date')} OR p.progress_date>v.verified_date))
AND NOT EXISTS(SELECT 1 FROM rtl_verification prior WHERE prior.rtl_id=r.id AND prior.rowid<v.rowid AND (NOT ${validDate('prior.verified_date')} OR prior.verified_date>v.verified_date))
AND json_type(v.assessment_json)='object'
AND json_type(v.assessment_json,'$.definition')='text' AND length(trim(json_extract(v.assessment_json,'$.definition')))>0 AND json_extract(v.assessment_json,'$.definition')=json_extract(t.target_json,'$.definition')
AND json_type(v.assessment_json,'$.source')='text' AND length(trim(json_extract(v.assessment_json,'$.source')))>0 AND json_extract(v.assessment_json,'$.source')=json_extract(t.target_json,'$.source')
AND json_type(v.assessment_json,'$.unit') IN ('text','null') AND json_extract(v.assessment_json,'$.unit') IS json_extract(t.target_json,'$.unit') AND v.unit IS json_extract(t.target_json,'$.unit')
AND json_type(v.assessment_json,'$.comparability')='text' AND length(trim(json_extract(v.assessment_json,'$.comparability')))>0 AND json_extract(v.assessment_json,'$.comparability')=json_extract(t.target_json,'$.comparability')
AND json_type(v.assessment_json,'$.criteriaAssessment')='text' AND length(trim(json_extract(v.assessment_json,'$.criteriaAssessment')))>0
AND json_type(v.assessment_json,'$.reason')='text' AND length(trim(json_extract(v.assessment_json,'$.reason')))>0
AND json_type(v.assessment_json,'$.progressSequence')='integer' AND json_extract(v.assessment_json,'$.progressSequence')=(SELECT coalesce(max(rowid),0) FROM rtl_progress WHERE rtl_id=r.id)
AND EXISTS(SELECT 1 FROM rtl_progress WHERE rtl_id=r.id)
AND ((json_extract(t.target_json,'$.kind')='QUALITATIVE' AND json_extract(t.target_json,'$.direction') IS NULL AND json_extract(t.target_json,'$.value') IS NULL AND json_extract(t.target_json,'$.upperValue') IS NULL)
 OR (json_extract(t.target_json,'$.kind')='NUMERIC' AND json_type(t.target_json,'$.unit')='text' AND length(trim(json_extract(t.target_json,'$.unit')))>0 AND typeof(v.actual_value) IN ('integer','real') AND abs(v.actual_value)<=1.7976931348623157e308 AND json_type(t.target_json,'$.value') IN ('integer','real') AND CASE json_extract(t.target_json,'$.direction') WHEN 'MIN' THEN v.actual_value>=json_extract(t.target_json,'$.value') WHEN 'MAX' THEN v.actual_value<=json_extract(t.target_json,'$.value') WHEN 'EXACT' THEN v.actual_value=json_extract(t.target_json,'$.value') WHEN 'RANGE' THEN json_type(t.target_json,'$.upperValue') IN ('integer','real') AND v.actual_value BETWEEN json_extract(t.target_json,'$.value') AND json_extract(t.target_json,'$.upperValue') ELSE 0 END));
CREATE TRIGGER rtl_v4_verification_date BEFORE INSERT ON rtl_verification WHEN NOT ${validDate('NEW.verified_date')} BEGIN SELECT RAISE(ABORT,'Invalid RTL verification date'); END;
CREATE TRIGGER rtl_v4_progress_date BEFORE INSERT ON rtl_progress WHEN NOT ${validDate('NEW.progress_date')} BEGIN SELECT RAISE(ABORT,'Invalid RTL progress date'); END;
CREATE TRIGGER rtl_v4_authorization_insert BEFORE INSERT ON rtl_closure_authorizations WHEN NEW.consumed<>0 OR rtl_closure_authorized(NEW.rtl_id,NEW.verification_id,NEW.snapshot_json,NEW.sha256,NEW.account_id)<>1 BEGIN SELECT RAISE(ABORT,'Trusted closure authorization required'); END;
CREATE TRIGGER rtl_v4_authorization_delete BEFORE DELETE ON rtl_closure_authorizations BEGIN SELECT RAISE(ABORT,'RTL authorization append only'); END;
CREATE TRIGGER rtl_v4_authorization_update BEFORE UPDATE ON rtl_closure_authorizations WHEN OLD.consumed<>0 OR NEW.consumed<>1 OR NEW.id IS NOT OLD.id OR NEW.rtl_id IS NOT OLD.rtl_id OR NEW.verification_id IS NOT OLD.verification_id OR NEW.snapshot_json IS NOT OLD.snapshot_json OR NEW.sha256 IS NOT OLD.sha256 OR NEW.account_id IS NOT OLD.account_id OR NEW.created_at IS NOT OLD.created_at OR rtl_closure_authorized(OLD.rtl_id,OLD.verification_id,OLD.snapshot_json,OLD.sha256,OLD.account_id)<>1 OR NOT EXISTS(SELECT 1 FROM rtl r JOIN rtl_closures c ON c.rtl_id=r.id WHERE r.id=OLD.rtl_id AND r.state='CLOSED' AND c.snapshot_json=OLD.snapshot_json AND c.sha256=OLD.sha256) BEGIN SELECT RAISE(ABORT,'Invalid authorization consumption'); END;
CREATE TRIGGER rtl_v4_closure_witness BEFORE INSERT ON rtl_closures WHEN NOT EXISTS(SELECT 1 FROM rtl_closure_authorizations a JOIN rtl r ON r.id=a.rtl_id JOIN rtl_valid_closure_verifications v ON v.rtl_id=r.id AND v.id=a.verification_id WHERE a.rtl_id=NEW.rtl_id AND a.consumed=0 AND r.state='REVIEW' AND a.snapshot_json=NEW.snapshot_json AND a.sha256=NEW.sha256 AND date(NEW.created_at,'+7 hours')<=date('now','+7 hours') AND date(NEW.created_at,'+7 hours')>=v.verified_date AND json_extract(NEW.snapshot_json,'$.id')=r.id AND json_extract(NEW.snapshot_json,'$.state')='CLOSED' AND json_extract(NEW.snapshot_json,'$.revision')=r.revision+1 AND json_extract(NEW.snapshot_json,'$.targetRevision')=r.target_revision AND json_extract(NEW.snapshot_json,'$.closedAt')=NEW.created_at AND a.account_id=(SELECT account_id FROM db_meta WHERE singleton=1) AND rtl_closure_authorized(a.rtl_id,a.verification_id,a.snapshot_json,a.sha256,a.account_id)=1) BEGIN SELECT RAISE(ABORT,'Trusted current closure witness required'); END;
CREATE TRIGGER rtl_v4_close_authorized BEFORE UPDATE OF state ON rtl WHEN NEW.state='CLOSED' AND NOT EXISTS(SELECT 1 FROM rtl_closure_authorizations a JOIN rtl_closures c ON c.rtl_id=a.rtl_id JOIN rtl_valid_closure_verifications v ON v.id=a.verification_id AND v.rtl_id=a.rtl_id WHERE a.rtl_id=NEW.id AND a.consumed=0 AND OLD.state='REVIEW' AND a.snapshot_json=c.snapshot_json AND a.sha256=c.sha256 AND json_extract(c.snapshot_json,'$.revision')=NEW.revision AND json_extract(c.snapshot_json,'$.targetRevision')=NEW.target_revision AND json_extract(c.snapshot_json,'$.closedAt')=NEW.closed_at AND rtl_closure_authorized(a.rtl_id,a.verification_id,a.snapshot_json,a.sha256,a.account_id)=1) BEGIN SELECT RAISE(ABORT,'Trusted closure authorization required'); END;
`
/** Additive migration: no original table/constraint/trigger is dropped or rebuilt. */
export const RTL_V4_SQL=`ALTER TABLE rtl ADD COLUMN revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0);
ALTER TABLE rtl ADD COLUMN target_revision INTEGER NOT NULL DEFAULT 0 CHECK(target_revision>=0);
ALTER TABLE rtl ADD COLUMN created_at TEXT;
ALTER TABLE rtl_progress ADD COLUMN correction_of TEXT REFERENCES rtl_progress(id);
ALTER TABLE rtl_progress ADD COLUMN reason TEXT;
ALTER TABLE rtl_progress ADD COLUMN created_at TEXT;
ALTER TABLE rtl_progress ADD COLUMN attachment_revision INTEGER;
ALTER TABLE rtl_verification ADD COLUMN target_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rtl_verification ADD COLUMN assessment_json TEXT CHECK(assessment_json IS NULL OR json_valid(assessment_json));
ALTER TABLE rtl_verification ADD COLUMN created_at TEXT;
ALTER TABLE rtl_verification ADD COLUMN attachment_revision INTEGER;
CREATE TABLE progress_files(progress_id TEXT NOT NULL REFERENCES rtl_progress(id),file_id TEXT NOT NULL REFERENCES files(id),PRIMARY KEY(progress_id,file_id));
CREATE TABLE rtl_origins(rtl_id TEXT PRIMARY KEY REFERENCES rtl(id),snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),sha256 TEXT NOT NULL CHECK(length(sha256)=64));
CREATE TABLE rtl_targets(rtl_id TEXT NOT NULL REFERENCES rtl(id),revision INTEGER NOT NULL CHECK(revision>=0),target_json TEXT NOT NULL CHECK(json_valid(target_json)),due_date TEXT NOT NULL,reason TEXT NOT NULL CHECK(length(trim(reason))>0),created_at TEXT NOT NULL,PRIMARY KEY(rtl_id,revision));
CREATE TABLE rtl_dispositions(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,finding_id TEXT NOT NULL REFERENCES findings(id),decision TEXT NOT NULL CHECK(decision IN ('CREATE','DEFERRED','NO_ACTION')),reason TEXT NOT NULL CHECK(length(trim(reason))>0),rtl_id TEXT REFERENCES rtl(id),created_at TEXT NOT NULL);
CREATE TABLE rtl_links(rtl_id TEXT PRIMARY KEY REFERENCES rtl(id),previous_rtl_id TEXT NOT NULL REFERENCES rtl(id),reason TEXT NOT NULL CHECK(length(trim(reason))>0),CHECK(rtl_id<>previous_rtl_id));
CREATE TABLE rtl_closures(rtl_id TEXT PRIMARY KEY REFERENCES rtl(id),snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),sha256 TEXT NOT NULL CHECK(length(sha256)=64),created_at TEXT NOT NULL);
CREATE TABLE rtl_evaluation_snapshots(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)),sha256 TEXT NOT NULL CHECK(length(sha256)=64),reason TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE rtl_cycle_candidates(id TEXT PRIMARY KEY,snapshot_id TEXT NOT NULL REFERENCES rtl_evaluation_snapshots(id),finding_id TEXT NOT NULL REFERENCES findings(id),rtl_id TEXT REFERENCES rtl(id),reason TEXT NOT NULL,created_at TEXT NOT NULL);
${['rtl_origins','rtl_targets','rtl_dispositions','rtl_links','rtl_closures','rtl_evaluation_snapshots','rtl_cycle_candidates','rtl_progress','progress_files'].map(immutable).join('\n')}
CREATE TRIGGER rtl_v4_revision BEFORE UPDATE ON rtl WHEN NEW.revision<>OLD.revision+1 BEGIN SELECT RAISE(ABORT,'Stale RTL revision'); END;
CREATE TRIGGER rtl_v4_source_lock BEFORE UPDATE ON rtl WHEN NEW.id IS NOT OLD.id OR NEW.finding_id IS NOT OLD.finding_id OR NEW.action_text IS NOT OLD.action_text OR NEW.owner IS NOT OLD.owner OR NEW.created_at IS NOT OLD.created_at BEGIN SELECT RAISE(ABORT,'RTL source/action immutable'); END;
CREATE TRIGGER rtl_v4_no_delete BEFORE DELETE ON rtl BEGIN SELECT RAISE(ABORT,'RTL append only'); END;
CREATE TRIGGER rtl_v4_target_guard BEFORE UPDATE ON rtl WHEN (NEW.target_revision IS NOT OLD.target_revision OR NEW.target_definition IS NOT OLD.target_definition OR NEW.baseline_value IS NOT OLD.baseline_value OR NEW.target_value IS NOT OLD.target_value OR NEW.unit IS NOT OLD.unit OR NEW.due_date IS NOT OLD.due_date) AND (EXISTS(SELECT 1 FROM rtl_verification WHERE rtl_id=OLD.id) OR NEW.target_revision<>OLD.target_revision+1 OR NOT EXISTS(SELECT 1 FROM rtl_targets WHERE rtl_id=OLD.id AND revision=NEW.target_revision AND due_date=NEW.due_date AND json_extract(target_json,'$.definition')=NEW.target_definition AND json_extract(target_json,'$.baselineValue') IS NEW.baseline_value AND json_extract(target_json,'$.value') IS NEW.target_value AND json_extract(target_json,'$.unit') IS NEW.unit)) BEGIN SELECT RAISE(ABORT,'RTL target locked or revision missing'); END;
CREATE TRIGGER rtl_v4_state_guard BEFORE UPDATE OF state ON rtl WHEN NEW.state<>OLD.state AND NOT ((OLD.state='OPEN' AND NEW.state='IN_PROGRESS') OR (OLD.state='IN_PROGRESS' AND NEW.state='REVIEW') OR (OLD.state='REVIEW' AND NEW.state IN ('IN_PROGRESS','CLOSED'))) BEGIN SELECT RAISE(ABORT,'Invalid RTL transition'); END;
CREATE TRIGGER rtl_v4_close_guard BEFORE UPDATE OF state ON rtl WHEN NEW.state='CLOSED' AND (NOT EXISTS(SELECT 1 FROM rtl_closures WHERE rtl_id=NEW.id) OR NOT EXISTS(SELECT 1 FROM rtl_verification WHERE rowid=(SELECT rowid FROM rtl_verification WHERE rtl_id=NEW.id ORDER BY verified_date DESC,rowid DESC LIMIT 1) AND verified=1 AND result='TERCAPAI' AND target_revision=NEW.target_revision AND assessment_json IS NOT NULL)) BEGIN SELECT RAISE(ABORT,'RTL closure snapshot/latest verification required'); END;
CREATE TRIGGER rtl_v4_progress_insert BEFORE INSERT ON rtl_progress WHEN EXISTS(SELECT 1 FROM rtl WHERE id=NEW.rtl_id AND state='CLOSED') BEGIN SELECT RAISE(ABORT,'Closed RTL immutable'); END;
CREATE TRIGGER rtl_v4_target_insert BEFORE INSERT ON rtl_targets WHEN EXISTS(SELECT 1 FROM rtl WHERE id=NEW.rtl_id AND state='CLOSED') OR EXISTS(SELECT 1 FROM rtl_verification WHERE rtl_id=NEW.rtl_id) BEGIN SELECT RAISE(ABORT,'Verified RTL target immutable'); END;
CREATE TRIGGER rtl_v4_origin_insert BEFORE INSERT ON rtl_origins WHEN EXISTS(SELECT 1 FROM rtl WHERE id=NEW.rtl_id AND state='CLOSED') BEGIN SELECT RAISE(ABORT,'Closed RTL immutable'); END;
CREATE TRIGGER rtl_v4_link_insert BEFORE INSERT ON rtl_links WHEN EXISTS(SELECT 1 FROM rtl WHERE id=NEW.rtl_id AND state='CLOSED') BEGIN SELECT RAISE(ABORT,'Closed RTL immutable'); END;
CREATE TRIGGER rtl_v4_verification_order BEFORE INSERT ON rtl_verification WHEN EXISTS(SELECT 1 FROM rtl_verification WHERE rtl_id=NEW.rtl_id AND verified_date>NEW.verified_date) BEGIN SELECT RAISE(ABORT,'Misleading verification backdate'); END;
CREATE TRIGGER rtl_v4_file_insert BEFORE INSERT ON verification_files WHEN EXISTS(SELECT 1 FROM rtl_verification v JOIN rtl r ON r.id=v.rtl_id WHERE v.id=NEW.verification_id AND (r.state='CLOSED' OR v.attachment_revision IS NULL OR r.revision<>v.attachment_revision)) BEGIN SELECT RAISE(ABORT,'Confirmed/closed verification files immutable'); END;
CREATE TRIGGER rtl_v4_progress_file_insert BEFORE INSERT ON progress_files WHEN EXISTS(SELECT 1 FROM rtl_progress p JOIN rtl r ON r.id=p.rtl_id WHERE p.id=NEW.progress_id AND (r.state='CLOSED' OR p.attachment_revision IS NULL OR r.revision<>p.attachment_revision)) BEGIN SELECT RAISE(ABORT,'Progress evidence locked'); END;
CREATE TRIGGER rtl_v4_file_update BEFORE UPDATE ON verification_files BEGIN SELECT RAISE(ABORT,'Verification file links append only'); END;
CREATE TRIGGER rtl_v4_file_delete BEFORE DELETE ON verification_files BEGIN SELECT RAISE(ABORT,'Verification file links append only'); END;
${RTL_HARDENING_SQL}`
export const RTL_V4_SHA256=createHash('sha256').update(RTL_V4_SQL).digest('hex')
export function migrateRtlV4(db:Database.Database){
 const version=Number(db.pragma('user_version',{simple:true})),row=db.prepare('SELECT sha256 FROM schema_migrations WHERE version=4').get() as {sha256:string}|undefined
 if(version===4){if(row?.sha256!==RTL_V4_SHA256)throw Error('MIGRATION_HASH_MISMATCH: rtl v4');return false}
 if(version!==3||row)throw Error('UNSUPPORTED_SCHEMA: RTL requires intact v3')
 if((db.prepare('SELECT sha256 FROM schema_migrations WHERE version=3').get() as any)?.sha256!==SUPERVISION_V3_SHA256)throw Error('MIGRATION_HASH_MISMATCH: supervision v3')
 db.transaction(()=>{db.exec(RTL_V4_SQL);db.prepare('INSERT INTO schema_migrations(version,sha256) VALUES(4,?)').run(RTL_V4_SHA256);db.pragma('user_version=4')}).immediate();return true
}
export const migrateRTLV4=migrateRtlV4
