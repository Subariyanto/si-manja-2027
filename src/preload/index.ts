import {contextBridge,ipcRenderer} from 'electron'
contextBridge.exposeInMainWorld('simanja',Object.freeze({
 info:()=>ipcRenderer.invoke('app:info'),
 saveProfile:(payload:{name:string})=>ipcRenderer.invoke('simulation:saveProfile',payload),
 planning:Object.freeze({list:(p?:unknown)=>ipcRenderer.invoke('planning:list',p),saveProgram:(p?:unknown)=>ipcRenderer.invoke('planning:saveProgram',p),changeStatus:(p?:unknown)=>ipcRenderer.invoke('planning:changeStatus',p),removeProgram:(p?:unknown)=>ipcRenderer.invoke('planning:removeProgram',p),previewTargets:(p?:unknown)=>ipcRenderer.invoke('planning:previewTargets',p),confirmTargets:(p?:unknown)=>ipcRenderer.invoke('planning:confirmTargets',p),saveTarget:(p?:unknown)=>ipcRenderer.invoke('planning:saveTarget',p),removeTarget:(p?:unknown)=>ipcRenderer.invoke('planning:removeTarget',p),saveRpm:(p?:unknown)=>ipcRenderer.invoke('planning:saveRpm',p),removeRpm:(p?:unknown)=>ipcRenderer.invoke('planning:removeRpm',p),summary:(p?:unknown)=>ipcRenderer.invoke('planning:summary',p),exportPlan:(p?:unknown)=>ipcRenderer.invoke('planning:exportPlan',p)}),
 schools:Object.freeze({
 list:(p?:unknown)=>ipcRenderer.invoke('schools:list',p),stats:()=>ipcRenderer.invoke('schools:stats'),save:(p:unknown)=>ipcRenderer.invoke('schools:save',p),archive:(p:unknown)=>ipcRenderer.invoke('schools:archive',p),detail:(id:string)=>ipcRenderer.invoke('schools:detail',id),template:()=>ipcRenderer.invoke('schools:template'),export:()=>ipcRenderer.invoke('schools:export'),previewImport:()=>ipcRenderer.invoke('schools:previewImport'),confirmImport:(p:unknown)=>ipcRenderer.invoke('schools:confirmImport',p)
  }),
  mapping:Object.freeze({
   periods:Object.freeze({list:()=>ipcRenderer.invoke('periods:list'),save:(p:unknown)=>ipcRenderer.invoke('periods:save',p),remove:(id:string)=>ipcRenderer.invoke('periods:remove',id)}),
   master:Object.freeze({get:()=>ipcRenderer.invoke('master:get'),openReference:(p:unknown)=>ipcRenderer.invoke('master:openReference',p)}),
   baseline:Object.freeze({list:(p?:unknown)=>ipcRenderer.invoke('baseline:list',p),detail:(id:string)=>ipcRenderer.invoke('baseline:detail',id),save:(p:unknown)=>ipcRenderer.invoke('baseline:save',p),remove:(id:string)=>ipcRenderer.invoke('baseline:remove',id),template:()=>ipcRenderer.invoke('baseline:template'),export:(p?:unknown)=>ipcRenderer.invoke('baseline:export',p),previewImport:(p:unknown)=>ipcRenderer.invoke('baseline:previewImport',p),confirmImport:(p:unknown)=>ipcRenderer.invoke('baseline:confirmImport',p)}),
   priorities:Object.freeze({list:(p?:unknown)=>ipcRenderer.invoke('priorities:list',p),detail:(id:string)=>ipcRenderer.invoke('priorities:detail',id),save:(p:unknown)=>ipcRenderer.invoke('priorities:save',p),remove:(id:string)=>ipcRenderer.invoke('priorities:remove',id),summary:(p:unknown)=>ipcRenderer.invoke('priorities:summary',p),exportSummary:(p:unknown)=>ipcRenderer.invoke('priorities:exportSummary',p)})
  })
}))
