import {contextBridge,ipcRenderer} from 'electron'
contextBridge.exposeInMainWorld('simanja',Object.freeze({
 info:()=>ipcRenderer.invoke('app:info'),
 saveProfile:(payload:{name:string})=>ipcRenderer.invoke('simulation:saveProfile',payload),
 schools:Object.freeze({
 list:(p?:unknown)=>ipcRenderer.invoke('schools:list',p),stats:()=>ipcRenderer.invoke('schools:stats'),save:(p:unknown)=>ipcRenderer.invoke('schools:save',p),archive:(p:unknown)=>ipcRenderer.invoke('schools:archive',p),detail:(id:string)=>ipcRenderer.invoke('schools:detail',id),template:()=>ipcRenderer.invoke('schools:template'),export:()=>ipcRenderer.invoke('schools:export'),previewImport:()=>ipcRenderer.invoke('schools:previewImport'),confirmImport:(p:unknown)=>ipcRenderer.invoke('schools:confirmImport',p)
 })
}))
