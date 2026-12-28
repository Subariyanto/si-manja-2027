export type PlanFilter={periodId?:string;schoolId?:string;programId?:string;month?:string;function3p?:string;search?:string;status?:string}
export type ProgramInput={id?:string;expectedRevision?:number;periodId:string;title:string;objective:string|null}
export type TargetInput={id?:string;expectedRevision?:number;programId:string;schoolId:string;priorityId:string|null;targetDefinition:string;targetValue:number|null;targetUnit:string|null;direction:string|null;dueDate:string|null;successMeasure:string|null;reference:string|null;reason:string|null;confirmed:boolean}
export type RpmInput={id?:string;expectedRevision?:number;targetId:string;title:string;scheduledDate:string|null;objective:string|null;functions:string[];methods:string[];activityPlan:string|null;participants:string|null;expectedOutput:string|null;successMeasure:string;plannedEvidence:string|null;reason:string|null;confirmed:boolean}
export type PlanningAPI={
 list:(filter?:PlanFilter)=>Promise<any>;
 saveProgram:(input:ProgramInput)=>Promise<any>;
 changeStatus:(input:{id:string;expectedRevision:number;status:'ACTIVE'|'CLOSED';confirmed:boolean;reason:string})=>Promise<any>;
 removeProgram:(input:{id:string;expectedRevision:number;confirmed:boolean})=>Promise<void>;
 previewTargets:(input:{programId:string;priorityIds:string[]})=>Promise<any>;
 confirmTargets:(input:{token:string;confirmed:boolean})=>Promise<any>;
 saveTarget:(input:TargetInput)=>Promise<any>;
 removeTarget:(input:{id:string;expectedRevision:number;confirmed:boolean})=>Promise<void>;
 saveRpm:(input:RpmInput)=>Promise<any>;
 removeRpm:(input:{id:string;expectedRevision:number;confirmed:boolean})=>Promise<void>;
 summary:(input:{mode:'PERIOD'|'CALENDAR'|'ACADEMIC';periodId?:string;year?:number;academicYear?:string})=>Promise<any>;
 exportPlan:(input:{format:'PDF'|'XLSX';document:'ANNUAL'|'SEMESTER'|'MATRIX'|'RPM'|'SCHEDULE';mode:'PERIOD'|'CALENDAR'|'ACADEMIC';periodId?:string;year?:number;academicYear?:string;rpmId?:string})=>Promise<any>;
}
