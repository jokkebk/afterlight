const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('desktop',{
  info:()=>ipcRenderer.invoke('info'),
  usage:()=>ipcRenderer.invoke('usage'),
  saveCard:bytes=>ipcRenderer.invoke('save-card',bytes),
  folder:()=>ipcRenderer.invoke('folder'),
  machinesList:()=>ipcRenderer.invoke('machines-list'),
  machinesSave:(label,folder,picture)=>ipcRenderer.invoke('machines-save',label,folder,picture),
  machinesDelete:id=>ipcRenderer.invoke('machines-delete',id),
  machinesOpen:id=>ipcRenderer.invoke('machines-open',id),
  start:(tab,cols,rows)=>ipcRenderer.invoke('start',tab,cols,rows),
  stop:tab=>ipcRenderer.invoke('stop',tab),
  close:tab=>ipcRenderer.invoke('close-tab',tab),
  input:(tab,id,data,binary)=>ipcRenderer.send('input',tab,id,data,binary),
  resize:(tab,id,cols,rows)=>ipcRenderer.send('resize',tab,id,cols,rows),
  consumed:(tab,id,n)=>ipcRenderer.send('consumed',tab,id,n),
  listen:fn=>{ipcRenderer.on('terminal',(_,message)=>fn(message));}
});
