import {contextBridge,ipcRenderer} from 'electron'
contextBridge.exposeInMainWorld('simanja',Object.freeze({
 info:()=>ipcRenderer.invoke('app:info'),
 saveProfile:(payload:{name:string})=>ipcRenderer.invoke('simulation:saveProfile',payload)
}))
