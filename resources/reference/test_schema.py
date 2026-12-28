"""Self-contained smoke tests. All data fictitious; temporary disk only, no network."""
from pathlib import Path
import copy
import json
import sqlite3
import tempfile
from db_reference import *

master=json.loads((ROOT/"master.json").read_text())
passes=[]
def passed(label):
    passes.append(label)
    print("LULUS - "+label)
def rejected(label, fn):
    try:
        fn()
    except (ValueError,sqlite3.IntegrityError,FileExistsError):
        passed(label)
    else:
        raise AssertionError("Should reject: "+label)

with tempfile.TemporaryDirectory(prefix="simanja-t3-test-") as d:
    p=Path(d)/"profile-A"/"Data"/"simanja.db"
    db=initialize_new(p,"SIMULATION-A",master)
    version=master["instrument_version"]
    assert p.is_file() and db.execute("SELECT count(*) FROM master_indicators").fetchone()[0]==24
    passed("DB fisik otomatis + import 24 indikator")
    rejected("File lama tidak ditimpa",lambda:initialize_new(p,"SIMULATION-A",master))
    with db:
        db.execute("INSERT INTO supervisor_profile(singleton,name,rank) VALUES(1,'Pengawas Simulasi','MUDA')")
        db.execute("INSERT INTO schools(id,name,level,ownership) VALUES('S1','MA Simulasi','MA','SWASTA')")
        db.execute("INSERT INTO schools(id,name,level,ownership) VALUES('S2','RA Simulasi','RA','SWASTA')")
        db.execute("INSERT INTO periods VALUES('P1','2026/2027',2,'2027-01-01','2027-06-30')")
    def sql(s,args=()):
        with db: db.execute(s,args)
    rejected("Foreign key menolak referensi madrasah palsu",lambda:sql("INSERT INTO baseline(id,school_id,period_id,source_type,source_ref,indicator_definition,observed_text) VALUES('X','TIDAK-ADA','P1','OBSERVASI','ref','indikator','temuan')"))
    v=create_visit(db,'S1','P1',version,'2027-01-02','LURING',['SM01','SM02','SM03','SM04'],"Simulasi empat indikator")
    assert metrics(db,v)["scope_count"]==4 and metrics(db,v)["achievement_pct"] is None
    passed("BT tidak menjadi nol, cakupan lingkup empat")
    def save(i,**kw):
        return save_draft(db,v,i,response(db,v,i)["revision"],**kw)
    def conf(i):
        return confirm(db,v,i,response(db,v,i)["revision"])
    rejected("Skor 4 ditolak",lambda:save('SM01',status="NUM",score=4))
    rejected("BB tidak boleh memiliki skor nol",lambda:save('SM01',status="BB",score=0))
    save('SM01',status="NUM",score=1)
    rejected("Skor tanpa bukti dan catatan tidak dapat dikonfirmasi",lambda:conf('SM01'))
    item=master["indicators"][0]
    opt=item["note_options"][-1]["id"]
    rejected("Dropdown tidak sesuai skor ditolak",lambda:save('SM01',status="NUM",score=1,note_option_id=opt))
    for i,s in [('SM01',1),('SM02',2),('SM03',3)]:
        save(i,status="NUM",score=s,evidence_method="DOKUMEN",evidence_ref="Rujukan fiktif",note_text="Catatan simulasi sesuai rubrik",
             change_evidence="Bukti perubahan fiktif" if s==3 else None,observed_result="Hasil fiktif" if s==3 else None)
        assert metrics(db,v)["numeric_count"]==s-1
        conf(i)
    save('SM04',status="BB",status_reason="Bukti tambahan diperlukan")
    conf('SM04')
    m=metrics(db,v)
    assert round(m["achievement_pct"],1)==66.7 and m["coverage_pct"]==75
    passed("Capaian 66,7% dan cakupan 75% benar (1,2,3,BB)")
    old=response(db,v,'SM01')
    save('SM01',status="NUM",score=1,evidence_method="DOKUMEN",evidence_ref="Rujukan simulasi baru",note_text="Catatan baru")
    assert response(db,v,'SM01')["confirmed"]==0 and metrics(db,v)["numeric_count"]==2
    passed("Perubahan bukti mereset konfirmasi")
    rejected("Revisi kedaluwarsa ditolak",lambda:confirm(db,v,'SM01',old["revision"]))
    conf('SM01')
    rejected("Konfirmasi tidak dapat tetap aktif saat bukti berubah melalui SQL",lambda:sql("UPDATE responses SET evidence_ref='lain',revision=revision+1 WHERE visit_id=? AND indicator_id='SM01'",(v,)))
    rejected("Master draf tidak menghasilkan laporan produksi",lambda:finalize(db,v,True))
    rejected("BB memerlukan persetujuan cakupan parsial",lambda:finalize(db,v,False,simulation=True))
    assert db.execute("SELECT count(*) FROM report_snapshots").fetchone()[0]==0
    passed("Snapshot gagal finalisasi ikut rollback")
    with db:
        db.execute("INSERT INTO findings VALUES('F1',?,'SM01','Temuan fiktif','Rekomendasi fiktif','TINGGI')",(v,))
        db.execute("INSERT INTO rtl(id,finding_id,action_text,owner,target_definition,due_date) VALUES('R1','F1','Tindakan fiktif','PIC Simulasi','Target terukur fiktif','2027-02-01')")
    rejected("RTL ditutup tanpa verifikasi ditolak",lambda:sql("UPDATE rtl SET state='CLOSED',closed_at=? WHERE id='R1'",(now(),)))
    with db:
        db.execute("INSERT INTO rtl_verification(id,rtl_id,verified_date,verifier,evidence_ref,observed_result,result,verified) VALUES('V1','R1','2027-01-10','Pengawas Simulasi','Ref fiktif','Hasil fiktif','TERCAPAI',1)")
        db.execute("INSERT INTO rtl_verification(id,rtl_id,verified_date,verifier,evidence_ref,observed_result,result,verified) VALUES('V2','R1','2027-01-11','Pengawas Simulasi','Ref fiktif','Hasil fiktif','BELUM',1)")
    rejected("Verifikasi terbaru belum tercapai, RTL tetap terbuka",lambda:sql("UPDATE rtl SET state='CLOSED',closed_at=? WHERE id='R1'",(now(),)))
    with db:
        db.execute("INSERT INTO rtl_verification(id,rtl_id,verified_date,verifier,evidence_ref,observed_result,result,verified) VALUES('V3','R1','2027-01-12','Pengawas Simulasi','Ref fiktif','Hasil fiktif','TERCAPAI',1)")
        db.execute("UPDATE rtl SET state='CLOSED',closed_at=? WHERE id='R1'",(now(),))
    passed("RTL berhasil ditutup sesudah hasil terverifikasi")
    snap=finalize(db,v,True,simulation=True)
    assert snap["type"]=="SIMULATION" and snap["metrics"]["numeric_count"]==3
    rejected("Laporan final tidak dapat diubah",lambda:sql("UPDATE report_snapshots SET snapshot_json='{}' WHERE visit_id=?",(v,)))
    rejected("Respons final tidak dapat diedit",lambda:save('SM02',status="BT"))
    rejected("Master berversi tidak dapat diubah",lambda:sql("UPDATE master_indicators SET title='ubah' WHERE version_id=?",(version,)))
    newer=copy.deepcopy(master); newer["instrument_version"]=version+"-SIM-BARU"; newer["indicators"][0]["title"]="Simulasi versi baru"
    with db: load_master(db,newer)
    assert json.loads(db.execute("SELECT snapshot_json FROM report_snapshots WHERE visit_id=?",(v,)).fetchone()[0])["master_version"]==version
    passed("Versi master baru tidak mengubah snapshot lama")
    v2=create_visit(db,'S2','P1',version,'2027-01-03','DARING',['SM07','SM08'],"Simulasi relevansi RA")
    save_draft(db,v2,'SM07',0,status="TR")
    rejected("TR tanpa alasan tidak dapat dikonfirmasi",lambda:confirm(db,v2,'SM07',1))
    save_draft(db,v2,'SM07',1,status="TR",status_reason="Konteks fiktif; contoh pengecualian setelah telaah")
    confirm(db,v2,'SM07',2)
    assert metrics(db,v2)["applicable_count"]==1 and metrics(db,v2)["numeric_count"]==0 and metrics(db,v2)["coverage_pct"]==0
    passed("TR beralasan dikecualikan; BT tetap masuk cakupan")
    save_draft(db,v2,'SM08',0,status="NUM",score=3,evidence_method="OBSERVASI",evidence_ref="Ref fiktif",note_text="Simulasi")
    rejected("Skor 3 tanpa bukti perubahan dan hasil ditolak",lambda:confirm(db,v2,'SM08',1))
    rejected("Tidak dapat mengisi indikator luar lingkup",lambda:save_draft(db,v2,'SM01',0,status="NUM",score=1))
    db.close()
    db=open_account(p,"SIMULATION-A")
    assert db.execute("SELECT count(*) FROM visits").fetchone()[0]==2
    passed("Data tetap utuh setelah tutup dan buka ulang DB")
    rejected("Master yang sudah dipakai tidak boleh ditambah indikator",lambda:sql("INSERT INTO master_indicators VALUES(?, 'SM99','T99',99,'tambahan','{}')",(version,)))
    rejected("Path bukti traversal ditolak",lambda:sql("INSERT INTO files(id,rel_path,original_name,mime,size_bytes,sha256) VALUES('X','Bukti/../rahasia','x','text/plain',0,?)",('0'*64,)))
    rejected("Isolasi identitas akun saat membuka profil",lambda:open_account(p,"SIMULATION-B"))
    snapshot=Path(d)/"staging.sqlite"
    backup_test_snapshot(db,snapshot)
    restored=open_account(snapshot,"SIMULATION-A")
    assert restored.execute("PRAGMA integrity_check").fetchone()[0]=="ok"
    assert restored.execute("SELECT count(*) FROM report_snapshots").fetchone()[0]==1
    restored.close()
    passed("Snapshot SQLite konsisten dan dapat dibuka pada staging")
    assert db.execute("PRAGMA foreign_key_check").fetchall()==[]
    db.close()
    passed("Relasi database bersih (foreign_key_check)")
print(f"TOTAL: {len(passes)}/{len(passes)} uji lulus; SQLite {sqlite3.sqlite_version}.")
