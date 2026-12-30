const {app,BrowserWindow,clipboard,ClipboardItem,dialog,ipcMain,Menu,protocol,screen,session}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {randomUUID}=require('node:crypto');
const {Session,asset,page}=require('./host.cjs');

app.setName('Afterlight');
protocol.registerSchemesAsPrivileged([{scheme:'afterlight',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const contexts=new Map();
let windowSerial=0;
const cabinetNames={'terminal-74':'Terminal 74','aster-73':'Aster 73','ibm-5153':'IBM 5153',
  'commodore-1702':'Commodore 1702','adm-3a':'Lear Siegler ADM-3A','dec-vt100':'DEC VT100','mac-128k':'Macintosh 128K'};
function sessionSnapshot(){
  return [...contexts.values()].filter(s=>!s.win.isDestroyed()&&!s.closing&&s.overview)
    .map(s=>({id:s.id,label:(s.startup?.label||cabinetNames[s.overview.model])+' · '+s.id,...s.overview}));
}
function sessionsChanged(){
  const snapshot=sessionSnapshot();
  for(const s of contexts.values())if(s.watching&&!s.win.isDestroyed())s.win.webContents.send('sessions-changed',snapshot);
}
const types={'.html':'text/html','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
async function serve(request){
  const filename=asset(request.url);
  if(!filename||request.method!=='GET')return new Response(null,{status:404});
  try {
    return new Response(await fs.promises.readFile(filename),{headers:{
      'Content-Security-Policy':csp,'Content-Type':types[path.extname(filename)],
      'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'
    }});
  }catch{return new Response(null,{status:404});}
}
function context(event){
  const frame=event.senderFrame;
  if(frame && frame===event.sender.mainFrame && frame.url===page)return contexts.get(event.sender);
}
ipcMain.handle('info',event=>{
  const state=context(event);
  if(state)return {cwd:state.cwd,home:state.cwd===os.homedir(),monaco:require('./monaco.cjs'),screenReader:app.isAccessibilitySupportEnabled(),startup:state.startup};
});
ipcMain.handle('session-folder',(event,tab,serial)=>context(event)?.sessions.get(tab)?.folder(serial));
// Renderers publish display metadata only. PTYs stay owned by their window.
ipcMain.on('sessions-publish',(event,overview)=>{
  const state=context(event);
  if(!state||!overview||!Object.hasOwn(cabinetNames,overview.model)||!Array.isArray(overview.tabs))return;
  const tabs=[];
  for(const item of overview.tabs.slice(0,200)){
    if(!item||typeof item!=='object'||!Number.isSafeInteger(item.key))continue;
    const shell=state.sessions.get(item.key);
    if(!shell||item.serial!==shell.serial||typeof item.title!=='string'||
       !['starting','live','exited'].includes(item.mode))continue;
    tabs.push({key:item.key,serial:item.serial,title:item.title.slice(0,120),mode:item.mode,
      name:typeof item.name==='string'?item.name.slice(0,144):'',
      active:item.active===true,unread:item.unread===true,attention:item.attention===true});
  }
  const next={model:overview.model,tabs};
  if(JSON.stringify(next)===JSON.stringify(state.overview))return;
  state.overview=next;sessionsChanged();
});
ipcMain.handle('sessions-watch',(event,watch)=>{
  const state=context(event);
  if(!state||typeof watch!=='boolean')return [];
  state.watching=watch;return watch?sessionSnapshot():[];
});
ipcMain.handle('sessions-focus',(event,id,key,serial)=>{
  if(!context(event)||!Number.isSafeInteger(id)||!Number.isSafeInteger(key)||!Number.isSafeInteger(serial))return false;
  const target=[...contexts.values()].find(s=>s.id===id);
  const shell=target?.sessions.get(key);
  if(!target||target.closing||target.win.isDestroyed()||!shell||shell.serial!==serial)return false;
  target.win.webContents.send('terminal',{kind:'focus-session',tab:key,id:serial});
  if(target.win.isMinimized())target.win.restore();
  target.win.show();target.win.focus();
  return true;
});
// Requested once a second only while the settings popover is visible.
ipcMain.handle('usage',event=>{
  if(!context(event))return;
  return app.getAppMetrics().reduce((sum,m)=>sum+m.cpu.cumulativeCPUUsage,0);
});
function cardBytes(bytes){
  return bytes instanceof Uint8Array&&bytes.length<=16*1024*1024&&
    Buffer.from(bytes.subarray(0,8)).equals(Buffer.from('89504e470d0a1a0a','hex'));
}
// No general clipboard read permission. Pasting uses the user's paste event.
ipcMain.handle('copy-card',async(event,bytes)=>{
  const state=context(event);
  if(!state||state.closing||!cardBytes(bytes))throw Error('Invalid machine picture');
  await clipboard.write([new ClipboardItem({'image/png':new Blob([bytes],{type:'image/png'})})]);
});
// Only the native dialog supplies a destination. Other downloads stay blocked.
ipcMain.handle('save-card',async(event,bytes)=>{
  const state=context(event);
  if(!state||state.busy||state.closing||!cardBytes(bytes))return;
  state.busy=true;
  try{
    const {canceled,filePath}=await dialog.showSaveDialog(state.win,{
      title:'Save machine settings and sample picture',defaultPath:'Afterlight.png',
      filters:[{name:'PNG image',extensions:['png']}]
    });
    if(canceled||state.win.isDestroyed())return;
    if(path.extname(filePath).toLowerCase()!=='.png')throw Error('Expected PNG destination');
    await fs.promises.writeFile(filePath,bytes);
  }finally{state.busy=false;}
});
async function openFolder(state){
  if(!state||state.busy)return;
  state.busy=true;
  try {
    const {canceled,filePaths}=await dialog.showOpenDialog(state.win,{
      title:'Open a new shell in folder',defaultPath:state.cwd,properties:['openDirectory']
    });
    if(!canceled&&filePaths.length===1&&!state.win.isDestroyed())openWindow(filePaths[0]);
  }finally{state.busy=false;}
}
ipcMain.handle('folder',event=>openFolder(context(event)));
// Private labels and folders live beside, never inside, the portable record.
const libraryPath=()=>path.join(app.getPath('userData'),'saved-machines.json');
async function readMachines(){
  const {machine}=await import('./machine.mjs');
  let records;
  try{records=JSON.parse(await fs.promises.readFile(libraryPath(),'utf8'));}
  catch(error){if(error.code==='ENOENT')return [];throw error;}
  if(!Array.isArray(records))throw Error('Invalid machine library');
  return records.map(item=>{
    if(typeof item.id!=='string'||typeof item.label!=='string'||!item.label.trim()||
       (item.cwd!==null&&typeof item.cwd!=='string')||item.picture?.version!==1)throw Error('Invalid machine');
    return {id:item.id,label:item.label,cwd:item.cwd,picture:machine(item.picture)};
  });
}
let libraryQueue=Promise.resolve();
function libraryTask(action){
  const next=libraryQueue.then(action);
  libraryQueue=next.catch(()=>{});
  return next;
}
async function writeMachines(records){
  const file=libraryPath(),tmp=file+'.'+randomUUID()+'.tmp';
  try{await fs.promises.writeFile(tmp,JSON.stringify(records,null,2),{mode:0o600});await fs.promises.rename(tmp,file);}
  finally{await fs.promises.rm(tmp,{force:true});}
}
ipcMain.handle('machines-list',event=>context(event)?libraryTask(readMachines):[]);
ipcMain.handle('machines-save',(event,label,includeFolder,picture)=>{
  const state=context(event);
  if(!state||typeof label!=='string'||!label.trim()||label.trim().length>80||typeof includeFolder!=='boolean')return false;
  return libraryTask(async()=>{
    const {machine}=await import('./machine.mjs');
    const records=await readMachines();
    records.push({id:randomUUID(),label:label.trim(),cwd:includeFolder?state.cwd:null,picture:machine(picture)});
    await writeMachines(records);return true;
  });
});
ipcMain.handle('machines-delete',(event,id)=>{
  if(!context(event)||typeof id!=='string')return false;
  return libraryTask(async()=>{const records=await readMachines();
    const next=records.filter(item=>item.id!==id);
    if(next.length===records.length)return false;
    await writeMachines(next);return true;});
});
ipcMain.handle('machines-open',async(event,id)=>{
  const state=context(event);
  if(!state||state.busy||typeof id!=='string')return false;
  state.busy=true;
  try{
    const item=(await libraryTask(readMachines)).find(x=>x.id===id);
    if(!item||state.win.isDestroyed())return false;
    let cwd=item.cwd??os.homedir();
    try{if(!(await fs.promises.stat(cwd)).isDirectory())throw Error();}
    catch{
      const answer=await dialog.showMessageBox(state.win,{type:'warning',message:'Starting folder is unavailable',
        detail:cwd,buttons:['Cancel','Choose folder…'],defaultId:0,cancelId:0});
      if(answer.response!==1||state.win.isDestroyed())return false;
      const selected=await dialog.showOpenDialog(state.win,{title:'Choose a starting folder',properties:['openDirectory']});
      if(selected.canceled||selected.filePaths.length!==1||state.win.isDestroyed())return false;
      cwd=selected.filePaths[0];
      try{if(!(await fs.promises.stat(cwd)).isDirectory())return false;}catch{return false;}
    }
    openWindow(cwd,item);return true;
  }finally{state.busy=false;}
});
// A tab number is local to this window. A separate serial inside Session
// protects a restarted shell from delayed writes and acknowledgements.
ipcMain.handle('start',(event,tab,cols,rows)=>{
  const state=context(event);
  if(!state||state.busy||state.closing||!Number.isSafeInteger(tab)||tab<=0)return false;
  const {sessions,win}=state;
  let shell=sessions.get(tab);
  if(shell?.child)return false;
  if(!shell){
    shell=new Session(message=>{
      if(win.isDestroyed())return;
      if(message.kind!=='exited')return win.webContents.send('terminal',{tab,...message});
      sessions.delete(tab);
      if(!sessions.size||(state.closing&&!live(state).length))win.destroy();
      else if(!state.closing)win.webContents.send('terminal',{kind:'removed',tab,id:message.id});
    });
    sessions.set(tab,shell);
  }
  try{shell.start(state.cwd,cols,rows);return true;}
  catch{return false;}
});
ipcMain.handle('stop',(e,tab)=>confirmEnd(context(e),'stop',tab));
ipcMain.handle('close-tab',(e,tab)=>confirmEnd(context(e),'tab',tab));
for(const [channel,method] of [['input','input'],['resize','resize'],['consumed','ack']]){
  ipcMain.on(channel,(e,tab,...args)=>context(e)?.sessions.get(tab)?.[method](...args));
}
const live=state=>[...state.sessions.values()].filter(s=>s.child);
async function confirmEnd(state,action,tab){
  if(!state||state.busy||state.closing)return;
  const {sessions,win}=state;
  const whole=action==='window';
  const target=sessions.get(tab);
  if(!whole&&!target)return;
  const active=whole?live(state):target.child?[target]:[];
  state.busy=true;
  try{
    if(active.length){
      const {response}=await dialog.showMessageBox(win,{
        type:'question',message:active.length>1?'End all '+active.length+' terminal sessions?':'End this terminal session?',
        detail:'Running programs will receive a hangup signal. Unsaved work may be lost.',
        buttons:['Keep running',active.length>1?'End all sessions':'End session'],defaultId:0,cancelId:0
      });
      if(response!==1||win.isDestroyed())return;
    }
    if(whole){
      state.closing=true;
      if(!live(state).length)win.destroy();
      else for(const shell of live(state))shell.stop();
    }else if(sessions.get(tab)!==target){
      return; // It exited while the confirmation sheet was open.
    }else if(target.child){
      target.stop();
    }else if(action==='tab'){
      sessions.delete(tab);
      if(!sessions.size)win.destroy();
      else win.webContents.send('terminal',{kind:'removed',tab});
    }
  }finally{state.busy=false;}
}
function openWindow(cwd,startup=null){
  const {width,height}=screen.getPrimaryDisplay().workAreaSize;
  const win=new BrowserWindow({title:startup?'Afterlight — '+startup.label:'Afterlight',width:Math.min(1480,width),height:Math.min(1080,height),
    minWidth:800,minHeight:580,backgroundColor:'#101411',show:false,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,
      nodeIntegration:false,webviewTag:false,spellcheck:false,devTools:false}});
  const web=win.webContents;
  const state={win,cwd,startup,id:++windowSerial,sessions:new Map()};
  if(startup)win.on('page-title-updated',event=>event.preventDefault());
  contexts.set(web,state);
  web.setWindowOpenHandler(()=>({action:'deny'}));
  web.on('will-navigate',e=>e.preventDefault());
  web.on('will-redirect',e=>e.preventDefault());
  web.on('will-attach-webview',e=>e.preventDefault());
  web.on('render-process-gone',()=>{win.destroy();});
  win.on('close',e=>{
    if(live(state).length){e.preventDefault();confirmEnd(state,'window');}
  });
  win.once('closed',()=>{contexts.delete(web);for(const shell of live(state))shell.stop();sessionsChanged();});
  win.on('enter-full-screen',()=>web.send('terminal',{kind:'fullscreen'}));
  win.once('ready-to-show',()=>win.show());
  win.loadURL(page);
}
app.whenReady().then(()=>{
  const profile=session.defaultSession;
  profile.protocol.handle('afterlight',serve);
  profile.setPermissionRequestHandler((_web,_permission,answer)=>answer(false));
  profile.setPermissionCheckHandler(()=>false);
  profile.on('will-download',event=>event.preventDefault());
  const requested=process.argv.find(arg=>arg.startsWith('--workspace='))?.slice(12);
  let initial=os.homedir();
  if(requested!==undefined){
    try{
      if(!fs.statSync(requested).isDirectory())throw Error();
      initial=path.resolve(requested);
    }catch{
      dialog.showErrorBox('Afterlight','Cannot open the requested working folder.');
      app.quit();return;
    }
  }
  const current=()=>contexts.get(BrowserWindow.getFocusedWindow()?.webContents);
  const create=()=>openWindow(current()?.cwd??initial);
  const command=(label,accelerator,kind)=>({label,accelerator,click:(_,win)=>{
    const target=win??current()?.win;
    if(target&&contexts.has(target.webContents))target.webContents.send('terminal',{kind});
  }});
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Afterlight',submenu:[{role:'about'},command('Rendering and zoom…',undefined,'settings'),{type:'separator'},{role:'hide'},{role:'quit'}]},
    {label:'Session',submenu:[
      command('New tab','CmdOrCtrl+T','new-tab'),command('Close tab','CmdOrCtrl+W','close-tab'),
      command('Previous tab','CmdOrCtrl+Shift+[','previous-tab'),command('Next tab','CmdOrCtrl+Shift+]','next-tab'),
      command('Rename session…','CmdOrCtrl+Shift+R','rename-session'),
      command('All sessions…','CmdOrCtrl+Shift+K','all-sessions'),
      {type:'separator'},{label:'New window',accelerator:'CmdOrCtrl+N',click:create},
      {label:'New window in folder…',accelerator:'CmdOrCtrl+O',click:()=>openFolder(current())},
      {label:'Close window',accelerator:'CmdOrCtrl+Shift+W',click:()=>current()?.win.close()}]},
    {label:'Edit',submenu:[{role:'copy'},{role:'paste'},{role:'selectAll'}]},
    {label:'View',submenu:[
      command('Desk','CmdOrCtrl+1','desk'),command('Monitor','CmdOrCtrl+2','tube'),
      command('Close-up','CmdOrCtrl+3','focus'),command('Just the display','CmdOrCtrl+4','flat'),
      command('Toggle Direct Text','CmdOrCtrl+0','clean'),{type:'separator'},
      command('Show or hide controls','CmdOrCtrl+,','controls'),command('Themes…','CmdOrCtrl+Shift+P','picture'),
      {type:'separator'},{role:'togglefullscreen'}]},
    {label:'Window',submenu:[{role:'minimize'}]}
  ]));
  create();
});
app.on('window-all-closed',()=>app.quit());
