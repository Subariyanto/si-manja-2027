// Stage 5 backend contract: returned DB rows are camelCase; JSON master stays canonical.
export type VisitInput={schoolId:string;periodId:string;versionId?:string;rpmId:string|null;visitDate:string;mode:'LURING'|'DARING'|'CAMPURAN';directReason:string|null;scope:'FULL'|'SELECTED';scopeReason:string|null;indicatorIds?:string[];confirmedDuplicate:boolean}
export type ResponseInput={visitId:string;indicatorId:string;expectedRevision:number;expectedVisitRevision:number;status:'BT'|'BB'|'TR'|'NUM';score:number|null;evidenceMethod:'DOKUMEN'|'OBSERVASI'|'WAWANCARA'|'DATA'|'KOMBINASI'|null;evidenceOptionId:string|null;evidenceRef:string|null;noteOptionId:string|null;noteText:string|null;statusReason:string|null;evidenceNeed:string|null;changeEvidence:string|null;observedResult:string|null}
export type SupervisionAPI={
 attach:(input:{visitId:string;indicatorId:string;expectedRevision:number;expectedVisitRevision:number;purpose:'BUKTI'|'HASIL'})=>Promise<any>;
 detach:(input:{visitId:string;indicatorId:string;fileId:string;expectedRevision:number;expectedVisitRevision:number;confirmed:true})=>Promise<any>;
 inspectFile:(input:{visitId:string;indicatorId:string;fileId:string})=>Promise<any>;
 list:(input?:{schoolId?:string;periodId?:string;state?:'DRAFT'|'FINAL';mode?:'LURING'|'DARING'|'CAMPURAN';dateFrom?:string;dateTo?:string;search?:string})=>Promise<any>;
 detail:(input:{visitId:string})=>Promise<any>;
 createVisit:(input:VisitInput)=>Promise<any>;
 previewScope:(input:{visitId:string;expectedRevision:number;scope:'FULL'|'SELECTED';scopeReason:string|null;indicatorIds?:string[]})=>Promise<any>;
 changeScope:(input:{token:string;confirmed:true})=>Promise<any>;
 saveResponse:(input:ResponseInput)=>Promise<any>;
 confirmResponse:(input:{visitId:string;indicatorId:string;expectedRevision:number;expectedVisitRevision:number;confirmed:true})=>Promise<any>;
 saveActivity:(input:{visitId:string;expectedVisitRevision:number;id?:string;expectedRevision?:number;function3p:'PEMANTAUAN'|'PENILAIAN'|'PEMBINAAN';spmiStage:string|null;activityText:string;outputText:string;participantRef:string|null})=>Promise<any>;
 removeActivity:(input:{visitId:string;id:string;expectedRevision:number;expectedVisitRevision:number;confirmed:true})=>Promise<any>;
 saveContribution:(input:{visitId:string;expectedVisitRevision:number;id?:string;expectedRevision?:number;collaborator:string;rank?:'MUDA'|'MADYA'|'UTAMA'|'LAINNYA'|null;contribution:string;outputRef:string|null})=>Promise<any>;
 removeContribution:(input:{visitId:string;id:string;expectedRevision:number;expectedVisitRevision:number;confirmed:true})=>Promise<any>;
 saveFinding:(input:{visitId:string;expectedVisitRevision:number;id?:string;expectedRevision?:number;indicatorId:string;findingText:string;recommendation:string;urgency:'MENDESAK'|'TINGGI'|'SEDANG'|'RENDAH';reason:string;confirmed:true})=>Promise<any>;
 removeFinding:(input:{visitId:string;id:string;expectedRevision:number;expectedVisitRevision:number;confirmed:true})=>Promise<any>;
 finalize:(input:{visitId:string;expectedRevision:number;type:'SIMULATION';partialAcknowledged:boolean;confirmed:true})=>Promise<any>;
 createCorrection:(input:{visitId:string;expectedRevision:number;reason:string;visitDate:string;mode:'LURING'|'DARING'|'CAMPURAN';confirmed:true})=>Promise<any>;
}
