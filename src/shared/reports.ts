export const REPORT_KINDS=['SUPERVISION','RECAP','PROGRAM','RTL','RHK'] as const
export type ReportKind=typeof REPORT_KINDS[number]
export type ReportFilter={kind:ReportKind;schoolId?:string;periodId?:string;visitId?:string;year?:number;quarter?:number;dateFrom?:string;dateTo?:string;level?:'RA'|'MI'|'MTs'|'MA'|'MAK';ownership?:'NEGERI'|'SWASTA';scope?:'FULL'|'SELECTED';state?:'DRAFT'|'FINAL'|'OPEN'|'IN_PROGRESS'|'REVIEW'|'CLOSED';selectedActivityIds?:string[];rhkText?:string}
export type ReportCell=string|number|null
export type ReportSection={title:string;headers:string[];rows:ReportCell[][]}
export type ReportSourceRef={type:string;id:string;sha256?:string;version?:string;revision?:number}
export type ReportModel={token:string;title:string;kind:ReportKind;label:string;generatedAt:string;filter:ReportFilter;identity:Record<string,unknown>|null;sections:ReportSection[];notes:string[];sourceRefs:ReportSourceRef[];revision:string}
export type ReportExportMetadata={format:'PDF'|'XLSX';path:string;sha256:string;sizeBytes:number}
export type ReportExportRecord=ReportExportMetadata&{id:string;kind:ReportKind;title:string;createdAt:string;filter:ReportFilter;sourceRefs:ReportSourceRef[];revision:string;accountId:string;modelSha256:string}
export type ReportActivityOption={id:string;visitId:string;date:string;schoolId:string;schoolName:string;function3p:string;activityText:string;outputText:string;source:string;followUp:string}
export type ReportOptions={kinds:{value:ReportKind;label:string}[];schools:any[];periods:any[];visits:any[];activities:ReportActivityOption[];timezone:string}
export type ReportsAPI={options:()=>Promise<ReportOptions>;preview:(filter:ReportFilter)=>Promise<ReportModel>;history:()=>Promise<ReportExportRecord[]>;exportFile:(input:{token:string;format:'PDF'|'XLSX';landscape:boolean;confirmed:true})=>Promise<any>;openExport:(input:{id:string;target:'file'|'folder'})=>Promise<any>}
