// Stage 6 contract. All returned database fields are camelCase; origin/closure are immutable JSON.
export type RTLDirection='MIN'|'MAX'|'EXACT'|'RANGE'
export type RTLTarget={kind:'NUMERIC'|'QUALITATIVE';definition:string;baselineDescription:string;baselineValue:number|null;source:string;unit:string|null;comparability:string;direction:RTLDirection|null;value:number|null;upperValue:number|null;criteria:string}
export type RTLScope={schoolId?:string;periodId?:string;state?:'OPEN'|'IN_PROGRESS'|'REVIEW'|'CLOSED';overdueOnly?:boolean;urgency?:'MENDESAK'|'TINGGI'|'SEDANG'|'RENDAH';search?:string;dueFrom?:string;dueTo?:string;dueToday?:boolean}
export type RTLMutation={rtlId:string;expectedRevision:number}
export type RTLCreate={findingId:string;expectedRevision:number;confirmed:true;confirmedDuplicate:boolean;actionText:string;owner:string;dueDate:string;target:RTLTarget;linkedRtlId?:string|null;linkReason?:string|null}
export type RTLVerify=RTLMutation&{verifiedDate:string;verifier:string;evidenceRef:string;observedResult:string;actualValue:number|null;unit:string|null;definition:string;source:string;comparability:string;criteriaAssessment:string;reason:string;result:'TERCAPAI'|'BELUM'|'BELUM_TERUKUR';verified:boolean;confirmed:true}
export type RTLAPI={
 sources:(input?:{schoolId?:string;periodId?:string})=>Promise<any>;
 list:(input?:RTLScope)=>Promise<any>;
 detail:(input:{rtlId:string})=>Promise<any>;
 create:(input:RTLCreate)=>Promise<any>;
 dispose:(input:{findingId:string;expectedRevision:number;decision:'DEFERRED'|'NO_ACTION';reason:string;confirmed:true})=>Promise<any>;
 progress:(input:RTLMutation&{progressDate:string;note:string;correctionOf?:string|null;reason?:string|null;confirmed:true})=>Promise<any>;
 changeState:(input:RTLMutation&{state:'IN_PROGRESS'|'REVIEW';reason:string;confirmed:true})=>Promise<any>;
 revise:(input:RTLMutation&{target:RTLTarget;dueDate:string;reason:string;confirmed:true})=>Promise<any>;
 verify:(input:RTLVerify)=>Promise<any>;
 close:(input:RTLMutation&{confirmed:true})=>Promise<any>;
 evaluation:(input?:RTLScope)=>Promise<any>;
 exportSnapshot:(input:{scope:RTLScope;expectedRevision:number;confirmed:true;reason:string;selectedRtlIds?:string[]})=>Promise<any>;
}
// create/dispose expectedRevision is sources[].revision (append-only source decision sequence).
// All RTL mutations return detail with revision + 1. create starts revision=0 and state OPEN.
// attachProgress / attachVerification payload: {rtlId, expectedRevision, entry: domain fields excluding rtlId/expectedRevision}.
// Attachments are separate IPC: file verifier must be installed before closing RTL with files.
// Legacy v3 detail/list: legacy=true, readOnly=true, provenanceStatus=LEGACY_V3_UNVERIFIED.
// origin/target/closure are null; current source context is explicitly not immutable proof.
// All legacy RTL mutations fail RTL_LEGACY_READ_ONLY; legacy is excluded from validClosedCount,
// but included in closureDenominator with legacyActionCount/legacyClosedCount reported separately.
// Verification assessment JSON binds numeric progressSequence to the latest progress rowid.
// exportSnapshot expectedRevision is evaluation().revision (append-only domain audit count), not an RTL revision.
// Any audited contributing mutation invalidates a reviewed evaluation; snapshot success advances it.
