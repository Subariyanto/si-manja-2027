-- SI-MANJA 2027 T3 | schema v1 | SQLite lokal per akun.
-- Migrasi awal pada database BARU saja. Lihat README. Jangan gunakan pada DB versi lama.
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA busy_timeout = 5000;
BEGIN IMMEDIATE;
CREATE TABLE db_meta (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 account_id TEXT NOT NULL CHECK(length(trim(account_id))>0),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE supervisor_profile (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 name TEXT NOT NULL CHECK(length(trim(name))>0), nip TEXT, rank TEXT NOT NULL CHECK(rank IN ('MUDA','MADYA','UTAMA','LAINNYA')),
 institution TEXT, district TEXT
);
CREATE TABLE schools (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name))>0),
 level TEXT NOT NULL CHECK(level IN ('RA','MI','MTs','MA','MAK')),
 ownership TEXT NOT NULL CHECK(ownership IN ('NEGERI','SWASTA')),
 nsm TEXT UNIQUE, npsn TEXT UNIQUE, principal TEXT, address TEXT, contact TEXT,
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1))
);
CREATE TABLE periods (
 id TEXT PRIMARY KEY NOT NULL, academic_year TEXT NOT NULL, semester INTEGER NOT NULL CHECK(semester IN (1,2)),
 begin_date TEXT NOT NULL, end_date TEXT NOT NULL CHECK(end_date>=begin_date),
 UNIQUE(academic_year,semester)
);
CREATE TABLE instrument_versions (
 version_id TEXT PRIMARY KEY NOT NULL, schema_version TEXT NOT NULL, release_status TEXT NOT NULL CHECK(release_status IN ('DRAFT','VALIDATED')),
 sha256 TEXT NOT NULL UNIQUE CHECK(length(sha256)=64), master_json TEXT NOT NULL CHECK(json_valid(master_json)),
 imported_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE master_indicators (
 version_id TEXT NOT NULL REFERENCES instrument_versions(version_id),
 indicator_id TEXT NOT NULL, theme_id TEXT NOT NULL, ordinal INTEGER NOT NULL CHECK(ordinal>0),
 title TEXT NOT NULL, item_json TEXT NOT NULL CHECK(json_valid(item_json)),
 PRIMARY KEY(version_id,indicator_id), UNIQUE(version_id,ordinal)
);
CREATE TABLE baseline (
 id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id), period_id TEXT NOT NULL REFERENCES periods(id),
 source_type TEXT NOT NULL CHECK(source_type IN ('RAPOR_RESMI','EDM','TKA_INTERNAL','ASESMEN','AKREDITASI','OBSERVASI','RA','LAINNYA')),
 source_ref TEXT NOT NULL CHECK(length(trim(source_ref))>0), data_year INTEGER, indicator_definition TEXT NOT NULL,
 value_num REAL, numerator REAL, denominator REAL CHECK(denominator IS NULL OR denominator>0), unit TEXT,
 observed_text TEXT, notes TEXT, CHECK(value_num IS NOT NULL OR length(trim(coalesce(observed_text,'')))>0),
 CHECK(source_type <> 'TKA_INTERNAL' OR unit IS NOT NULL OR observed_text IS NOT NULL),
 UNIQUE(id,school_id,period_id)
);
CREATE TABLE priorities (
 id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id), period_id TEXT NOT NULL REFERENCES periods(id),
 baseline_id TEXT, problem TEXT NOT NULL, root_cause TEXT, priority TEXT NOT NULL CHECK(priority IN ('TINGGI','SEDANG','RENDAH')),
 target_definition TEXT, target_value REAL, target_unit TEXT, due_date TEXT,
 FOREIGN KEY(baseline_id,school_id,period_id) REFERENCES baseline(id,school_id,period_id),
 UNIQUE(id,school_id,period_id)
);
CREATE TABLE programs (
 id TEXT PRIMARY KEY NOT NULL, period_id TEXT NOT NULL REFERENCES periods(id), title TEXT NOT NULL,
 objective TEXT, status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN ('DRAFT','ACTIVE','CLOSED')),
 UNIQUE(id,period_id)
);
CREATE TABLE program_targets (
 id TEXT PRIMARY KEY NOT NULL, program_id TEXT NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id),
 period_id TEXT NOT NULL, priority_id TEXT, target_definition TEXT NOT NULL, target_value REAL, target_unit TEXT,
 FOREIGN KEY(program_id,period_id) REFERENCES programs(id,period_id),
 FOREIGN KEY(priority_id,school_id,period_id) REFERENCES priorities(id,school_id,period_id),
 UNIQUE(id,school_id,period_id)
);
CREATE TABLE rpm (
 id TEXT PRIMARY KEY NOT NULL, program_target_id TEXT NOT NULL, school_id TEXT NOT NULL, period_id TEXT NOT NULL,
 title TEXT NOT NULL, scheduled_date TEXT, activity_plan TEXT, success_measure TEXT NOT NULL,
 FOREIGN KEY(program_target_id,school_id,period_id) REFERENCES program_targets(id,school_id,period_id),
 UNIQUE(id,school_id,period_id)
);
CREATE TABLE visits (
 id TEXT PRIMARY KEY NOT NULL, school_id TEXT NOT NULL REFERENCES schools(id), period_id TEXT NOT NULL REFERENCES periods(id),
 rpm_id TEXT, version_id TEXT NOT NULL REFERENCES instrument_versions(version_id),
 visit_date TEXT NOT NULL, mode TEXT NOT NULL CHECK(mode IN ('LURING','DARING','CAMPURAN')),
 scope TEXT NOT NULL DEFAULT 'FULL' CHECK(scope IN ('FULL','SELECTED')), scope_reason TEXT,
 state TEXT NOT NULL DEFAULT 'DRAFT' CHECK(state IN ('DRAFT','FINAL')), final_at TEXT, partial_acknowledged INTEGER NOT NULL DEFAULT 0 CHECK(partial_acknowledged IN (0,1)),
 correction_of TEXT REFERENCES visits(id),
 CHECK(scope='FULL' OR length(trim(coalesce(scope_reason,'')))>0),
 CHECK((state='DRAFT' AND final_at IS NULL) OR (state='FINAL' AND final_at IS NOT NULL)),
 FOREIGN KEY(rpm_id,school_id,period_id) REFERENCES rpm(id,school_id,period_id),
 UNIQUE(id,version_id), UNIQUE(id,school_id,period_id)
);
CREATE TABLE visit_activities (
 id TEXT PRIMARY KEY NOT NULL, visit_id TEXT NOT NULL REFERENCES visits(id),
 function_3p TEXT NOT NULL CHECK(function_3p IN ('PEMANTAUAN','PENILAIAN','PEMBINAAN')),
 spmi_stage TEXT CHECK(spmi_stage IN ('MENETAPKAN','MEMETAKAN','MERENCANAKAN','MELAKSANAKAN','MENGEVALUASI','MENGENDALIKAN')),
 activity_text TEXT NOT NULL, output_text TEXT, participant_ref TEXT
);
CREATE TABLE responses (
 visit_id TEXT NOT NULL, version_id TEXT NOT NULL, indicator_id TEXT NOT NULL,
 in_scope INTEGER NOT NULL DEFAULT 1 CHECK(in_scope IN (0,1)),
 status TEXT NOT NULL DEFAULT 'BT' CHECK(status IN ('BT','BB','TR','NUM')),
 score INTEGER, evidence_method TEXT CHECK(evidence_method IN ('DOKUMEN','OBSERVASI','WAWANCARA','DATA','KOMBINASI')),
 evidence_option_id TEXT, evidence_ref TEXT, note_option_id TEXT, note_text TEXT,
 status_reason TEXT, change_evidence TEXT, observed_result TEXT,
 confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed IN (0,1)), confirmed_at TEXT, revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 PRIMARY KEY(visit_id,indicator_id),
 FOREIGN KEY(visit_id,version_id) REFERENCES visits(id,version_id),
 FOREIGN KEY(version_id,indicator_id) REFERENCES master_indicators(version_id,indicator_id),
 CHECK((status='NUM' AND score IS NOT NULL AND typeof(score)='integer' AND score BETWEEN 0 AND 3) OR (status<>'NUM' AND score IS NULL)),
 CHECK(in_scope=1 OR (status='BT' AND confirmed=0)),
 CHECK(status<>'BT' OR confirmed=0),
 CHECK((confirmed=0 AND confirmed_at IS NULL) OR (confirmed=1 AND confirmed_at IS NOT NULL)),
 CHECK(confirmed=0 OR (
    (status='NUM' AND evidence_method IS NOT NULL AND length(trim(coalesce(evidence_ref,'')))>0
     AND length(trim(coalesce(note_text,'')))>0 AND (score<>3 OR (length(trim(coalesce(change_evidence,'')))>0 AND length(trim(coalesce(observed_result,'')))>0)))
    OR (status IN ('BB','TR') AND length(trim(coalesce(status_reason,'')))>0)
 ))
);
CREATE TABLE files (
 id TEXT PRIMARY KEY NOT NULL, rel_path TEXT NOT NULL UNIQUE, original_name TEXT NOT NULL,
 mime TEXT NOT NULL, size_bytes INTEGER NOT NULL CHECK(size_bytes>=0), sha256 TEXT NOT NULL CHECK(length(sha256)=64),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 CHECK(substr(rel_path,1,5)='Bukti' AND substr(rel_path,6,1)='/' AND instr(rel_path,'..')=0
       AND instr(rel_path,char(92))=0 AND instr(rel_path,':')=0)
);
CREATE TABLE response_files (
 visit_id TEXT NOT NULL, indicator_id TEXT NOT NULL, file_id TEXT NOT NULL REFERENCES files(id),
 purpose TEXT NOT NULL DEFAULT 'BUKTI' CHECK(purpose IN ('BUKTI','HASIL')),
 PRIMARY KEY(visit_id,indicator_id,file_id),
 FOREIGN KEY(visit_id,indicator_id) REFERENCES responses(visit_id,indicator_id)
);
CREATE TABLE findings (
 id TEXT PRIMARY KEY NOT NULL, visit_id TEXT NOT NULL, indicator_id TEXT NOT NULL,
 finding_text TEXT NOT NULL CHECK(length(trim(finding_text))>0),
 recommendation TEXT NOT NULL, urgency TEXT NOT NULL CHECK(urgency IN ('MENDESAK','TINGGI','SEDANG','RENDAH')),
 FOREIGN KEY(visit_id,indicator_id) REFERENCES responses(visit_id,indicator_id)
);
CREATE TABLE rtl (
 id TEXT PRIMARY KEY NOT NULL, finding_id TEXT NOT NULL REFERENCES findings(id),
 action_text TEXT NOT NULL, owner TEXT NOT NULL CHECK(length(trim(owner))>0),
 target_definition TEXT NOT NULL CHECK(length(trim(target_definition))>0),
 baseline_value REAL, target_value REAL, unit TEXT, due_date TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'OPEN' CHECK(state IN ('OPEN','IN_PROGRESS','REVIEW','CLOSED')),
 closed_at TEXT, CHECK((state='CLOSED' AND closed_at IS NOT NULL) OR (state<>'CLOSED' AND closed_at IS NULL))
);
CREATE TABLE rtl_progress (
 id TEXT PRIMARY KEY NOT NULL, rtl_id TEXT NOT NULL REFERENCES rtl(id), progress_date TEXT NOT NULL,
 note TEXT NOT NULL CHECK(length(trim(note))>0)
);
CREATE TABLE rtl_verification (
 id TEXT PRIMARY KEY NOT NULL, rtl_id TEXT NOT NULL REFERENCES rtl(id),
 verified_date TEXT NOT NULL, verifier TEXT NOT NULL CHECK(length(trim(verifier))>0),
 evidence_ref TEXT NOT NULL CHECK(length(trim(evidence_ref))>0), observed_result TEXT NOT NULL CHECK(length(trim(observed_result))>0),
 actual_value REAL, unit TEXT, result TEXT NOT NULL CHECK(result IN ('TERCAPAI','BELUM','BELUM_TERUKUR')),
 verified INTEGER NOT NULL CHECK(verified IN (0,1))
);
CREATE TABLE verification_files (
 verification_id TEXT NOT NULL REFERENCES rtl_verification(id), file_id TEXT NOT NULL REFERENCES files(id),
 PRIMARY KEY(verification_id,file_id)
);
CREATE TABLE contributions (
 id TEXT PRIMARY KEY NOT NULL, visit_id TEXT NOT NULL REFERENCES visits(id), collaborator TEXT NOT NULL,
 rank TEXT NOT NULL CHECK(rank IN ('MUDA','MADYA','UTAMA','LAINNYA')), contribution TEXT NOT NULL, output_ref TEXT
);
CREATE TABLE report_snapshots (
 id TEXT PRIMARY KEY NOT NULL, visit_id TEXT NOT NULL UNIQUE REFERENCES visits(id),
 snapshot_json TEXT NOT NULL CHECK(json_valid(snapshot_json)), sha256 TEXT NOT NULL CHECK(length(sha256)=64),
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE audit_log (
 seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 entity TEXT NOT NULL, entity_id TEXT NOT NULL, event TEXT NOT NULL, detail TEXT
);
CREATE TABLE backup_history (
 id TEXT PRIMARY KEY NOT NULL, created_at TEXT NOT NULL, archive_name TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('SUCCESS','FAILED')), summary TEXT, sha256 TEXT
);
CREATE INDEX visits_school_period_idx ON visits(school_id,period_id);
CREATE INDEX rtl_due_idx ON rtl(state,due_date);
CREATE INDEX activities_visit_idx ON visit_activities(visit_id);
CREATE INDEX baseline_scope_idx ON baseline(school_id,period_id);
CREATE INDEX finding_visit_idx ON findings(visit_id,indicator_id);
CREATE INDEX progress_rtl_idx ON rtl_progress(rtl_id);
CREATE INDEX verification_rtl_idx ON rtl_verification(rtl_id);
CREATE VIEW visit_metrics AS
SELECT v.id AS visit_id,
 count(CASE WHEN r.in_scope=1 THEN 1 END) AS scope_count,
 count(CASE WHEN r.in_scope=1 AND NOT (r.status='TR' AND r.confirmed=1) THEN 1 END) AS applicable_count,
 count(CASE WHEN r.in_scope=1 AND r.status='NUM' AND r.confirmed=1 THEN 1 END) AS numeric_count,
 count(CASE WHEN r.in_scope=1 AND r.status='TR' AND r.confirmed=1 THEN 1 END) AS tr_count,
 count(CASE WHEN r.in_scope=1 AND r.status='BT' THEN 1 END) AS bt_count,
 count(CASE WHEN r.in_scope=1 AND r.status='BB' THEN 1 END) AS bb_count,
 count(CASE WHEN r.in_scope=1 AND r.status<>'BT' AND r.confirmed=0 THEN 1 END) AS pending_count,
 100.0*sum(CASE WHEN r.in_scope=1 AND r.status='NUM' AND r.confirmed=1 THEN r.score ELSE 0 END) /
   nullif(3*count(CASE WHEN r.in_scope=1 AND r.status='NUM' AND r.confirmed=1 THEN 1 END),0) AS achievement_pct,
 100.0*count(CASE WHEN r.in_scope=1 AND r.status='NUM' AND r.confirmed=1 THEN 1 END) /
   nullif(count(CASE WHEN r.in_scope=1 AND NOT (r.status='TR' AND r.confirmed=1) THEN 1 END),0) AS coverage_pct
FROM visits v LEFT JOIN responses r ON r.visit_id=v.id GROUP BY v.id;
-- Finalization guards; application owns transactions and checks JSON/hash, account, valid master options, file IO.
CREATE TRIGGER visit_insert_draft BEFORE INSERT ON visits WHEN NEW.state<>'DRAFT'
BEGIN SELECT RAISE(ABORT,'Visit must start as draft'); END;
CREATE TRIGGER visit_final_guard BEFORE UPDATE OF state ON visits WHEN NEW.state='FINAL' AND OLD.state='DRAFT'
BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM responses WHERE visit_id=NEW.id) <>
                  (SELECT count(*) FROM master_indicators WHERE version_id=NEW.version_id)
             OR (SELECT count(*) FROM responses WHERE visit_id=NEW.id AND in_scope=1)=0
             THEN RAISE(ABORT,'Scope incomplete') END;
 SELECT CASE WHEN NEW.scope='FULL' AND EXISTS(SELECT 1 FROM responses WHERE visit_id=NEW.id AND in_scope=0)
             THEN RAISE(ABORT,'Full scope requires all indicators') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM responses WHERE visit_id=NEW.id AND in_scope=1 AND status<>'BT' AND confirmed=0)
             THEN RAISE(ABORT,'Unconfirmed response') END;
 SELECT CASE WHEN NEW.partial_acknowledged=0 AND EXISTS(SELECT 1 FROM responses WHERE visit_id=NEW.id AND in_scope=1 AND status IN ('BT','BB'))
             THEN RAISE(ABORT,'Acknowledge partial review') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM report_snapshots WHERE visit_id=NEW.id)
             THEN RAISE(ABORT,'Snapshot required') END;
END;
CREATE TRIGGER visit_final_lock BEFORE UPDATE ON visits WHEN OLD.state='FINAL'
BEGIN SELECT RAISE(ABORT,'Final visit is immutable; create correction'); END;
CREATE TRIGGER visit_final_delete BEFORE DELETE ON visits WHEN OLD.state='FINAL'
BEGIN SELECT RAISE(ABORT,'Final visit is immutable'); END;
CREATE TRIGGER response_reconfirm BEFORE UPDATE ON responses 
WHEN OLD.confirmed=1 AND NEW.confirmed=1 AND (
 NEW.status IS NOT OLD.status OR NEW.score IS NOT OLD.score OR NEW.evidence_method IS NOT OLD.evidence_method OR
 NEW.evidence_option_id IS NOT OLD.evidence_option_id OR NEW.evidence_ref IS NOT OLD.evidence_ref OR
 NEW.note_option_id IS NOT OLD.note_option_id OR NEW.note_text IS NOT OLD.note_text OR NEW.status_reason IS NOT OLD.status_reason OR
 NEW.change_evidence IS NOT OLD.change_evidence OR NEW.observed_result IS NOT OLD.observed_result OR NEW.in_scope IS NOT OLD.in_scope)
BEGIN SELECT RAISE(ABORT,'Reset confirmation and review'); END;
CREATE TRIGGER response_rev_guard BEFORE UPDATE ON responses WHEN NEW.revision<>OLD.revision+1
BEGIN SELECT RAISE(ABORT,'Stale response revision'); END;
CREATE TRIGGER finding_confirm_insert BEFORE INSERT ON findings WHEN NOT EXISTS(
 SELECT 1 FROM responses WHERE visit_id=NEW.visit_id AND indicator_id=NEW.indicator_id AND in_scope=1 AND status='NUM' AND confirmed=1)
BEGIN SELECT RAISE(ABORT,'Finding requires confirmed numeric response'); END;
CREATE TRIGGER finding_confirm_update BEFORE UPDATE ON findings WHEN NOT EXISTS(
 SELECT 1 FROM responses WHERE visit_id=NEW.visit_id AND indicator_id=NEW.indicator_id AND in_scope=1 AND status='NUM' AND confirmed=1)
BEGIN SELECT RAISE(ABORT,'Finding requires confirmed numeric response'); END;
-- A finding must be re-reviewed, not left attached to an invalidated assessment.
CREATE TRIGGER response_finding_guard BEFORE UPDATE ON responses WHEN EXISTS(
 SELECT 1 FROM findings WHERE visit_id=OLD.visit_id AND indicator_id=OLD.indicator_id)
 AND (NEW.confirmed<>1 OR NEW.status<>'NUM')
BEGIN SELECT RAISE(ABORT,'Review linked finding before changing assessment'); END;
CREATE TRIGGER rtl_close_insert BEFORE INSERT ON rtl WHEN NEW.state='CLOSED'
BEGIN SELECT RAISE(ABORT,'RTL must start open'); END;
CREATE TRIGGER rtl_close_guard BEFORE UPDATE OF state ON rtl WHEN NEW.state='CLOSED' AND OLD.state<>'CLOSED'
 AND NOT EXISTS(SELECT 1 FROM rtl_verification WHERE rowid=(SELECT rowid FROM rtl_verification WHERE rtl_id=NEW.id ORDER BY verified_date DESC,rowid DESC LIMIT 1) AND verified=1 AND result='TERCAPAI')
BEGIN SELECT RAISE(ABORT,'Verified achieved result required'); END;
CREATE TRIGGER rtl_closed_verification_insert BEFORE INSERT ON rtl_verification WHEN EXISTS(SELECT 1 FROM rtl WHERE id=NEW.rtl_id AND state='CLOSED')
BEGIN SELECT RAISE(ABORT,'Closed RTL immutable'); END;
CREATE TRIGGER rtl_closed_lock BEFORE UPDATE ON rtl WHEN OLD.state='CLOSED'
BEGIN SELECT RAISE(ABORT,'Closed RTL immutable; new follow-up required'); END;
CREATE TRIGGER rtl_closed_delete BEFORE DELETE ON rtl WHEN OLD.state='CLOSED'
BEGIN SELECT RAISE(ABORT,'Closed RTL immutable'); END;
CREATE TRIGGER responses_insert_final_lock BEFORE INSERT ON responses WHEN EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER responses_update_final_lock BEFORE UPDATE ON responses WHEN EXISTS(SELECT 1 FROM visits WHERE id IN (OLD.visit_id,NEW.visit_id) AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER responses_delete_final_lock BEFORE DELETE ON responses WHEN EXISTS(SELECT 1 FROM visits WHERE id=OLD.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER visit_activities_insert_final_lock BEFORE INSERT ON visit_activities WHEN EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER visit_activities_update_final_lock BEFORE UPDATE ON visit_activities WHEN EXISTS(SELECT 1 FROM visits WHERE id IN (OLD.visit_id,NEW.visit_id) AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER visit_activities_delete_final_lock BEFORE DELETE ON visit_activities WHEN EXISTS(SELECT 1 FROM visits WHERE id=OLD.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER findings_insert_final_lock BEFORE INSERT ON findings WHEN EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER findings_update_final_lock BEFORE UPDATE ON findings WHEN EXISTS(SELECT 1 FROM visits WHERE id IN (OLD.visit_id,NEW.visit_id) AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER findings_delete_final_lock BEFORE DELETE ON findings WHEN EXISTS(SELECT 1 FROM visits WHERE id=OLD.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER contributions_insert_final_lock BEFORE INSERT ON contributions WHEN EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER contributions_update_final_lock BEFORE UPDATE ON contributions WHEN EXISTS(SELECT 1 FROM visits WHERE id IN (OLD.visit_id,NEW.visit_id) AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER contributions_delete_final_lock BEFORE DELETE ON contributions WHEN EXISTS(SELECT 1 FROM visits WHERE id=OLD.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER response_files_insert_final_lock BEFORE INSERT ON response_files WHEN EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER response_files_update_final_lock BEFORE UPDATE ON response_files WHEN EXISTS(SELECT 1 FROM visits WHERE id IN (OLD.visit_id,NEW.visit_id) AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER response_files_delete_final_lock BEFORE DELETE ON response_files WHEN EXISTS(SELECT 1 FROM visits WHERE id=OLD.visit_id AND state='FINAL')
BEGIN SELECT RAISE(ABORT,'Final visit immutable'); END;
CREATE TRIGGER instrument_versions_update_immutable BEFORE UPDATE ON instrument_versions
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER instrument_versions_delete_immutable BEFORE DELETE ON instrument_versions
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER master_indicators_update_immutable BEFORE UPDATE ON master_indicators
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER master_indicators_delete_immutable BEFORE DELETE ON master_indicators
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER report_snapshots_update_immutable BEFORE UPDATE ON report_snapshots
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER report_snapshots_delete_immutable BEFORE DELETE ON report_snapshots
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER files_update_immutable BEFORE UPDATE ON files
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER files_delete_immutable BEFORE DELETE ON files
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER audit_log_update_immutable BEFORE UPDATE ON audit_log
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER audit_log_delete_immutable BEFORE DELETE ON audit_log
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER rtl_verification_update_immutable BEFORE UPDATE ON rtl_verification
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER rtl_verification_delete_immutable BEFORE DELETE ON rtl_verification
BEGIN SELECT RAISE(ABORT,'Append only'); END;
CREATE TRIGGER attachment_insert_confirmed BEFORE INSERT ON response_files WHEN EXISTS(SELECT 1 FROM responses r WHERE (r.visit_id=NEW.visit_id AND r.indicator_id=NEW.indicator_id) AND confirmed=1)
BEGIN SELECT RAISE(ABORT,'Reset response confirmation before changing files'); END;
CREATE TRIGGER attachment_delete_confirmed BEFORE DELETE ON response_files WHEN EXISTS(SELECT 1 FROM responses r WHERE (r.visit_id=OLD.visit_id AND r.indicator_id=OLD.indicator_id) AND confirmed=1)
BEGIN SELECT RAISE(ABORT,'Reset response confirmation before changing files'); END;
CREATE TRIGGER attachment_update_confirmed BEFORE UPDATE ON response_files WHEN EXISTS(SELECT 1 FROM responses r WHERE ((r.visit_id=OLD.visit_id AND r.indicator_id=OLD.indicator_id) OR (r.visit_id=NEW.visit_id AND r.indicator_id=NEW.indicator_id)) AND confirmed=1)
BEGIN SELECT RAISE(ABORT,'Reset response confirmation before changing files'); END;
CREATE TRIGGER master_no_append_after_use BEFORE INSERT ON master_indicators WHEN EXISTS(SELECT 1 FROM visits WHERE version_id=NEW.version_id)
BEGIN SELECT RAISE(ABORT,'Master already in use'); END;
PRAGMA user_version=1;
COMMIT;
