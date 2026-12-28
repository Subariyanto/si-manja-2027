"""Reference harness for Stage 3 (Python 3 stdlib only). Not production Electron app.
Never opens legacy data; run test_schema.py for isolated demonstration.
"""
from pathlib import Path
import datetime as dt
import hashlib
import json
import sqlite3
import uuid

ROOT = Path(__file__).resolve().parent

def now():
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="milliseconds")

def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))

def sha(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()

def uid():
    return str(uuid.uuid4())

def connect(path):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    db.execute("PRAGMA busy_timeout=5000")
    db.execute("PRAGMA synchronous=FULL")
    return db

def open_account(path, account_id):
    # In the application account_id comes exclusively from a verified session.
    db = connect(path)
    try:
        row = db.execute("SELECT account_id FROM db_meta WHERE singleton=1").fetchone()
        if not row or row[0] != account_id:
            raise ValueError("Account mismatch")
        if db.execute("PRAGMA user_version").fetchone()[0] != 1:
            raise ValueError("Unsupported schema version")
        return db
    except Exception:
        db.close()
        raise

def validate_master(m):
    if not isinstance(m.get("instrument_version"), str):
        raise ValueError("Invalid version")
    ids = set()
    src = {r["id"] for r in m["sources"]}
    if len(m["indicators"]) != 24 or len(m["themes"]) != 8:
        raise ValueError("Expected 24 items and 8 themes")
    for item in m["indicators"]:
        if item["id"] in ids or set(item["rubric"]) != {"0", "1", "2", "3"}:
            raise ValueError("Duplicate item or invalid rubric")
        ids.add(item["id"])
        if {o["compatible_score"] for o in item["note_options"]} != set(range(4)):
            raise ValueError("Missing score template")
        if not all(o["requires_confirmation"] for o in item["note_options"]):
            raise ValueError("Notes require confirmation")
        if not all(r["source_id"] in src for r in item["regulatory_refs"]):
            raise ValueError("Invalid reference")
    if ids != {f"SM{i:02d}" for i in range(1, 25)}:
        raise ValueError("Invalid indicator IDs")

def load_master(db, master):
    validate_master(master)
    data = canonical(master)
    version = master["instrument_version"]
    row = db.execute("SELECT sha256 FROM instrument_versions WHERE version_id=?", (version,)).fetchone()
    if row:
        if row[0] != sha(data):
            raise ValueError("Version already exists with other contents")
        return version
    # Reference only imports the supplied draft; production validation requires approved release process.
    db.execute("INSERT INTO instrument_versions(version_id,schema_version,release_status,sha256,master_json) VALUES(?,?,?,?,?)",
               (version,master["schema_version"],"DRAFT",sha(data),data))
    db.executemany("INSERT INTO master_indicators VALUES(?,?,?,?,?,?)",
                   [(version,i["id"],i["theme_id"],i["number"],i["title"],canonical(i)) for i in master["indicators"]])
    return version

def initialize_new(path, account_id, master):
    path = Path(path)
    if path.exists():
        raise FileExistsError("Refuse overwriting existing data")
    path.parent.mkdir(parents=True, exist_ok=True)
    # File creation is exclusive (no accidental replacement).
    path.touch(mode=0o600, exist_ok=False)
    db = connect(path)
    try:
        db.executescript((ROOT/"schema.sql").read_text())
        with db:
            db.execute("INSERT INTO db_meta(singleton,account_id) VALUES(1,?)", (account_id,))
            load_master(db, master)
        return db
    except Exception:
        db.close()
        raise

def audit(db, entity, entity_id, event, detail=None):
    db.execute("INSERT INTO audit_log(entity,entity_id,event,detail) VALUES(?,?,?,?)",
               (entity,entity_id,event,detail))

def create_visit(db, school, period, version, date, mode, selected=None, reason=None):
    if db.execute("SELECT 1 FROM instrument_versions WHERE version_id=?", (version,)).fetchone() is None:
        raise ValueError("Unknown master")
    ids = [r[0] for r in db.execute("SELECT indicator_id FROM master_indicators WHERE version_id=? ORDER BY ordinal",(version,))]
    selection = set(ids if selected is None else selected)
    if not selection or not selection.issubset(ids):
        raise ValueError("Invalid scope")
    visit = uid()
    with db:
        db.execute("INSERT INTO visits(id,school_id,period_id,version_id,visit_date,mode,scope,scope_reason) VALUES(?,?,?,?,?,?,?,?)",
                   (visit,school,period,version,date,mode,"FULL" if selected is None else "SELECTED",reason))
        db.executemany("INSERT INTO responses(visit_id,version_id,indicator_id,in_scope) VALUES(?,?,?,?)",
                       [(visit,version,i,int(i in selection)) for i in ids])
        audit(db,"visit",visit,"CREATE")
    return visit

def response(db, visit, indicator):
    return dict(db.execute("SELECT * FROM responses WHERE visit_id=? AND indicator_id=?",(visit,indicator)).fetchone())

def save_draft(db, visit, indicator, expected_revision, *, status, score=None, evidence_method=None, evidence_option_id=None,
               evidence_ref=None, note_option_id=None, note_text=None, status_reason=None, change_evidence=None, observed_result=None):
    # Always reset confirmation on a save. Confirmation is separate explicit operation.
    item = json.loads(db.execute("""SELECT m.item_json FROM master_indicators m JOIN visits v
        ON v.version_id=m.version_id WHERE v.id=? AND m.indicator_id=?""",(visit,indicator)).fetchone()[0])
    if evidence_option_id is not None and evidence_option_id not in {x["id"] for x in item["evidence_options"]}:
        raise ValueError("Evidence option not in current item")
    if note_option_id is not None and note_option_id not in {x["id"] for x in item["note_options"] if status=="NUM" and x["compatible_score"]==score}:
        raise ValueError("Note not in compatible score")
    with db:
        c=db.execute("""UPDATE responses SET status=?,score=?,evidence_method=?,evidence_option_id=?,evidence_ref=?,
          note_option_id=?,note_text=?,status_reason=?,change_evidence=?,observed_result=?,confirmed=0,confirmed_at=NULL,
          revision=revision+1,updated_at=? WHERE visit_id=? AND indicator_id=? AND in_scope=1 AND revision=?""",
          (status,score,evidence_method,evidence_option_id,evidence_ref,note_option_id,note_text,status_reason,
           change_evidence,observed_result,now(),visit,indicator,expected_revision))
        if c.rowcount != 1:
            raise ValueError("Stale revision or out of scope")
        audit(db,"response",f"{visit}/{indicator}","SAVE_DRAFT")
    return response(db,visit,indicator)

def confirm(db, visit, indicator, expected_revision):
    with db:
        c=db.execute("""UPDATE responses SET confirmed=1,confirmed_at=?,revision=revision+1,updated_at=?
          WHERE visit_id=? AND indicator_id=? AND revision=? AND in_scope=1 AND status<>'BT'""",
          (now(),now(),visit,indicator,expected_revision))
        if c.rowcount!=1:
            raise ValueError("Stale revision or not confirmable")
        audit(db,"response",f"{visit}/{indicator}","CONFIRM")
    return response(db,visit,indicator)

def metrics(db, visit):
    return dict(db.execute("SELECT * FROM visit_metrics WHERE visit_id=?", (visit,)).fetchone())

def finalize(db, visit, acknowledge_partial=False, *, simulation=False):
    """Reference finalizer creates immutable simulation snapshots; draft master explicitly blocks production."""
    db.execute("BEGIN IMMEDIATE")
    try:
        v=dict(db.execute("SELECT * FROM visits WHERE id=?",(visit,)).fetchone())
        if v["state"]!="DRAFT":
            raise ValueError("Already finalized")
        version=dict(db.execute("SELECT * FROM instrument_versions WHERE version_id=?",(v["version_id"],)).fetchone())
        if version["release_status"]!="VALIDATED" and not simulation:
            raise ValueError("Master is draft; production finalization blocked")
        v["final_at"]=now()
        v["state"]="FINAL"
        v["partial_acknowledged"]=int(acknowledge_partial)
        school=dict(db.execute("SELECT * FROM schools WHERE id=?",(v["school_id"],)).fetchone())
        period=dict(db.execute("SELECT * FROM periods WHERE id=?",(v["period_id"],)).fetchone())
        prof=db.execute("SELECT * FROM supervisor_profile WHERE singleton=1").fetchone()
        snap={"type":"SIMULATION" if simulation else "LOCAL_SUPERVISION","visit":v,"school":school,"period":period,
              "supervisor":dict(prof) if prof else None,"master_version":version["version_id"],"master_sha256":version["sha256"],
              "master":json.loads(version["master_json"]),"metrics":metrics(db,visit),
              "responses":[dict(r) for r in db.execute("SELECT * FROM responses WHERE visit_id=? ORDER BY indicator_id",(visit,))]}
        for t in ("visit_activities","findings","contributions"):
            snap[t]=[dict(r) for r in db.execute(f"SELECT * FROM {t} WHERE visit_id=? ORDER BY id",(visit,))]
        snap["evidence_files"]=[dict(r) for r in db.execute("""SELECT rf.indicator_id,rf.purpose,f.* FROM response_files rf
              JOIN files f ON rf.file_id=f.id WHERE rf.visit_id=? ORDER BY rf.indicator_id,f.id""",(visit,))]
        snap["rtl_at_finalization"]=[dict(r) for r in db.execute("""SELECT r.* FROM rtl r JOIN findings f ON r.finding_id=f.id
              WHERE f.visit_id=? ORDER BY r.id""",(visit,))]
        payload=canonical(snap)
        db.execute("INSERT INTO report_snapshots(id,visit_id,snapshot_json,sha256) VALUES(?,?,?,?)",
                   (uid(),visit,payload,sha(payload)))
        db.execute("UPDATE visits SET state='FINAL',final_at=?,partial_acknowledged=? WHERE id=?",
                   (v["final_at"],v["partial_acknowledged"],visit))
        audit(db,"visit",visit,"FINALIZE_SIMULATION" if simulation else "FINALIZE")
        db.commit()
        return snap
    except Exception:
        db.rollback()
        raise

def backup_test_snapshot(db, dest):
    """Plain SQLite staging test only. NOT the user-facing encrypted backup/restore mechanism."""
    dest=Path(dest)
    if dest.exists():
        raise FileExistsError("Refuse overwriting snapshot")
    target=connect(dest)
    try:
        db.backup(target)
        if target.execute("PRAGMA integrity_check").fetchone()[0]!="ok":
            raise ValueError("Integrity check failed")
        if target.execute("PRAGMA foreign_key_check").fetchall():
            raise ValueError("Foreign key check failed")
    finally:
        target.close()
