import {prepareFonts} from '../../lib/crt/cabinets/fonts/index.mjs';
import {Terminal} from './node_modules/@xterm/xterm/lib/xterm.mjs';
import {Unicode11Addon} from './node_modules/@xterm/addon-unicode11/lib/addon-unicode11.mjs';
import {keyboard} from '../../lib/crt/cabinets/keyboard.mjs';
import {layoutVideo,video} from './video.mjs';
import {display} from './display.mjs';
import {sessionStack} from './stack.mjs';
import {appTitle,cleanName,genericApp,leaf,locationName,nameSessions} from './session-names.mjs';
import {machineCards} from './card.mjs';
import {explorer} from './explorer.mjs';

const $=id=>document.getElementById(id);
const {desktop}=window;
const browserDemo=document.body.dataset.platform==='browser';
const views=['clean','desk','tube','focus','flat'];
const board=$('keyboard'),monitor=$('monitor'),mount=$('terminal');
const deck=$('deck'),options=$('options'),pin=$('pin');
const session=$('session-panel');
const panels=new Map([[$('session-toggle'),session],[$('view-options'),options]]);
const shells=new Map(),held=new Set();
let stack,tab,serial=0,broken=false,rebuild,info;
export let crt;
export let term;

function notice(message){
  $('notice').textContent=message;
  $('notice').hidden=!message;
}

// The controls float above the stage. Revealing them never resizes the PTY.
let timer,pinned=false,interval;
const quality=$('quality'),graphics=$('graphics');
try{graphics.checked=localStorage.getItem('afterlight.graphics')!=='off';}catch{}
graphics.onchange=()=>{
  try{localStorage.setItem('afterlight.graphics',graphics.checked?'on':'off');}catch{}
  activeVideo={...activeVideo,graphics:graphics.checked};
  crt.layout();term.focus();
};
const videoKey=id=>'afterlight.video.'+id;
let activeVideo,gridPolicy;
const model=(id=monitor.value)=>id===activeVideo.model?activeVideo:video(id);
function choose(mode,grid){
  const model=monitor.value;
  activeVideo=layoutVideo({model,mode,grid},innerWidth,document.querySelector('.viewport').clientHeight);
  activeVideo.graphics=graphics.checked;
  gridPolicy=grid==='fit'?'fit':activeVideo.grid;
}
function selectVideo(id,requested){
  $('display-model').textContent=monitor.selectedOptions[0].textContent;
  let stored;
  try{stored=JSON.parse(localStorage.getItem(videoKey(id)));}catch{}
  choose(requested?.mode??stored?.mode,requested?.grid??stored?.grid??(browserDemo&&innerWidth<660?'fit':undefined));
}
export function applyVideo(mode,grid){
  choose(mode,grid);
  try{localStorage.setItem(videoKey(monitor.value),JSON.stringify({mode:activeVideo.id,grid:gridPolicy}));}catch{}
  fit();term.focus();
}
try{
  const saved=localStorage.getItem('afterlight.machine');
  if(Array.from(monitor.options).some(o=>o.value===saved))monitor.value=saved;
}catch{}
selectVideo(monitor.value);
try{
  const saved=localStorage.getItem('afterlight.rendering');
  if(['auto','eco','fine'].includes(saved))quality.value=saved;
}catch{}
quality.onchange=()=>{
  try{localStorage.setItem('afterlight.rendering',quality.value);}catch{}
  fit();term.focus();
};
function meter(open){
  if(!open||browserDemo){clearInterval(interval);interval=null;return;}
  if(interval)return;
  $('meter').textContent='Measuring…';
  let previous;
  const sample=async()=>{
    const now=performance.now(),draws=crt.draws,cpu=await desktop.usage();
    if(previous&&cpu>=previous.cpu){
      const seconds=(now-previous.now)/1000;
      $('meter').textContent='App CPU '+((cpu-previous.cpu)*100/seconds).toFixed(1)+'%  ·  '+
        Math.round((draws-previous.draws)/seconds)+' draws/s';
    }
    previous={now,draws,cpu};
  };
  sample();interval=setInterval(sample,1000);
}
function positionPanel(button,panel){
  const rect=button.getBoundingClientRect();
  const left=panel===session?rect.left:rect.left+(rect.width-panel.offsetWidth)/2;
  panel.style.left=Math.max(10,Math.min(innerWidth-panel.offsetWidth-10,left))+'px';
}
function menu(active=null){
  if(!active&&!menuOpen())return;
  for(const [button,panel] of panels){
    panel.hidden=panel!==active;
    button.setAttribute('aria-expanded',String(panel===active));
    if(!panel.hidden)positionPanel(button,panel);
  }
  meter(!options.hidden&&!document.hidden);
  if(active)stack?.dismiss();
  if(active===options&&document.body.dataset.view==='clean')$('render-info').textContent='Direct terminal';
}
const menuOpen=()=>!session.hidden||!options.hidden;
function hide(){
  clearTimeout(timer);
  if(!pinned)deck.classList.remove('shown');
}
function show(duration=2000){
  clearTimeout(timer);
  deck.classList.add('shown');
  timer=setTimeout(()=>{
    if(!deck.matches(':hover')&&!deck.contains(document.activeElement))hide();
  },duration);
}
function toggle(){
  if(!deck.classList.contains('shown')&&!menuOpen()){show();$('new-tab').focus();return;}
  dismiss();
}
function dismiss(){
  menu();
  if(pinned)setPinned(false);
  hide();term.focus();
}
function setPinned(value){
  pinned=value;
  document.body.classList.toggle('pinned',pinned);
  pin.setAttribute('aria-pressed',String(pinned));
  fit();
}
pin.setAttribute('aria-pressed','false');
pin.onclick=()=>{
  setPinned(!pinned);
  term.focus();show();
};
for(const [button,panel] of panels)button.onclick=()=>{
  const opening=panel.hidden;
  menu(opening?panel:null);
  if(!opening)term.focus();
  else if(panel===session)$('rename-session').focus();
  else (quality.offsetWidth?quality:$('view-options')).focus();
  show();
};
deck.addEventListener('pointerenter',()=>clearTimeout(timer));
deck.addEventListener('pointerleave',()=>{
  if(deck.classList.contains('shown'))show($('back-crt').hidden?550:3500);
});
document.addEventListener('visibilitychange',()=>meter(!document.hidden&&!options.hidden));
window.addEventListener('pointermove',e=>{if(!e.buttons&&e.clientY<=9)show();});
window.addEventListener('pointerdown',e=>{
  if(menuOpen()&&![...panels].some(([button,panel])=>button.contains(e.target)||panel.contains(e.target)))menu();
  if(!deck.contains(e.target)&&!$('stack').contains(e.target))hide();
},true);
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if(stack?.key(e)){e.preventDefault();e.stopPropagation();return;}
  if(e.metaKey&&e.shiftKey&&e.code==='KeyE'){
    e.preventDefault();openThemes('discover');return;
  }
  if(e.key==='Escape'&&(menuOpen()||deck.contains(e.target))){
    e.preventDefault();menu();hide();term.focus();return;
  }
  if(e.ctrlKey&&e.key==='Tab'){
    e.preventDefault();e.stopPropagation();cycle(e.shiftKey?-1:1);return;
  }
  if(!e.metaKey){
    if(e.target===term.textarea&&!['Shift','Control','Alt'].includes(e.key)){
      menu();hide();
    }
    return;
  }
  if(e.key==='a'&&document.activeElement===term.textarea){
    e.preventDefault();e.stopPropagation();term.selectAll();return;
  }
  if(!views[e.key])return;
  e.preventDefault();e.stopPropagation();$(views[e.key]).click();
},true);

function fit(){
  if(!rebuild)return; // A resize can arrive during the initial desktop.info() call.
  const {cols,rows}=model();
  for(const s of shells.values())if(s.term.cols!==cols||s.term.rows!==rows)s.term.resize(cols,rows);
  rebuild.resample(quality.value==='eco'?1:quality.value==='fine'?Math.max(2.5,devicePixelRatio*1.35):Math.max(2,devicePixelRatio));
  $('size').textContent=cols+' × '+rows;
  crt.layout();stack?.layout();
  for(const [button,panel] of panels)if(!panel.hidden)positionPanel(button,panel);
  $('display-toggle').setAttribute('aria-label','Compare signal and grid, '+cols+' columns by '+rows+' rows');
}
function clearModifiers(){
  held.clear();
  rebuild.release();
}
let previousCRT='desk';
function setView(view,keep=false){
  if(broken)view='clean';
  // Direct text is a temporary bypass. Only an explicit CRT view change
  // should reset the loupe and its position.
  else if(view==='clean'){
    if(document.body.dataset.view==='clean')view=previousCRT;
    else previousCRT=document.body.dataset.view;
  }else if(!keep)crt?.camera.reset();
  const direct=view==='clean'&&!broken;
  $('clean').disabled=broken;
  $('back-crt').hidden=!direct;
  $('clean').title=direct?'Back to CRT (⌘0)':'Direct text (⌘0)';
  $('clean').setAttribute('aria-label',$('clean').title);
  document.body.dataset.view=view;
  document.body.classList.toggle('desk',view==='desk');
  board.hidden=view!=='desk';
  clearModifiers();
  for(const key of views)$(key).setAttribute('aria-pressed',String(key===view));
  if(!keep)menu();
  fit();
  if(!keep)term.focus();
  if(direct)show(3500);
}
for(const key of views)$(key).onclick=()=>setView(key);
window.addEventListener('resize',()=>{
  if(gridPolicy==='fit')choose(activeVideo.id,'fit');
  fit();
});
window.addEventListener('blur',clearModifiers);
mount.onfocus=()=>term.focus();

function status(s,mode,text){
  s.mode=mode;s.text=text;
  publishSessions();
  if(s!==tab)return;
  $('status').textContent=text;
  $('end').disabled=mode!=='live'&&mode!=='exited';
  $('end').textContent=mode==='exited'?'Restart shell':'End session';
}
function activate(s,keepPicker=false){
  if(!keepPicker)stack?.dismiss();
  if(s!==tab){
    if(tab)tab.pane.hidden=true;
    tab=s;term=s.term;s.pane.hidden=false;
    if(crt){clearModifiers();crt.attach(term);fit();}
    status(s,s.mode,s.text);
  }
  s.unread=false;s.attention=false;publishSessions();
  term.focus();show();
}
function cycle(direction){
  const all=[...shells.values()];
  activate(all[(all.indexOf(tab)+direction+all.length)%all.length]);
}
const renameDialog=$('rename-dialog'),nameField=$('session-name');
let editing;
function rename(s){
  if(!s||document.querySelector('dialog[open]'))return;
  menu();stack.dismiss();hide();
  editing=s;
  $('rename-title').textContent='Rename session '+s.key;
  $('automatic-name').textContent='Automatic · '+s.automatic;
  nameField.value=(s.alias||s.automatic).slice(0,nameField.maxLength);
  renameDialog.showModal();nameField.select();
}
function setName(name){
  if(editing&&shells.get(editing.key)===editing){
    editing.alias=cleanName(name);
    publishSessions();
  }
  renameDialog.close();
}
$('rename-session').onclick=()=>rename(tab);
$('rename-form').onsubmit=e=>{e.preventDefault();setName(nameField.value);};
$('use-automatic').onclick=()=>setName('');
$('rename-cancel').onclick=()=>renameDialog.close();
renameDialog.onclose=()=>{
  // The queued close event can arrive after another tab has opened the editor.
  if(renameDialog.open)return;
  editing=null;nameField.value='';term.focus();
};

function trackName(s){
  s.term.parser.registerOscHandler(7,data=>{
    const folder=locationName(data);
    if(folder!==undefined){
      s.reported=true;
      if(s.folder!==folder){s.folder=folder;publishSessions();}
    }
    return true;
  });
  s.term.onTitleChange(value=>{
    const title=appTitle(value);
    if(s.title===title)return;
    s.title=title;
    publishSessions();
    if(!genericApp(title)||s.reported||!desktop.sessionFolder)return;
    const id=s.id;
    desktop.sessionFolder(s.key,id).then(folder=>{
      if(folder===undefined||s.reported||s.id!==id||shells.get(s.key)!==s)return;
      s.folder=cleanName(folder);
      publishSessions();
    }).catch(()=>{}); // Keep the starting folder when the OS can't report it.
  });
}
async function launch(s){
  if(!['loading','exited'].includes(s.mode))return;
  status(s,'starting','Starting…');
  if(!broken)notice('');
  s.term.reset();
  if(s===tab)term.focus();
  if(!await desktop.start(s.key,s.term.cols,s.term.rows)){
    status(s,'exited','No shell');
    notice('Could not start the login shell. Check the starting folder or open another folder.');
  }
}
function newTab(){
  const t=new Terminal({
  cols:term?.cols??model().cols,rows:term?.rows??model().rows,scrollback:5000,allowProposedApi:true,logLevel:'off',
  fontFamily:'Menlo, monospace',fontSize:18,fontWeight:500,minimumContrastRatio:4.5,
  cursorBlink:false,macOptionIsMeta:false,linkHandler:{activate(){}},
  theme:{background:'#030805',foreground:'#e7f6e8',cursor:'#aaffba',cursorAccent:'#041308',
    selectionBackground:'#668570',green:'#80f5ac',blue:'#7db6ff',yellow:'#ffd695',red:'#ff897c'}
});
  t.loadAddon(new Unicode11Addon());t.unicode.activeVersion='11';
  t.options.screenReaderMode=info.screenReader;
  const pane=document.createElement('div');
  const s={key:++serial,term:t,mode:'loading',text:'Starting…',pane,folder:info.home?'':leaf(info.cwd)};
  pane.className='shell-pane';pane.dataset.tabKey=s.key;
  shells.set(s.key,s);
  mount.append(pane);t.open(pane);
  t.onResize(({cols,rows})=>{if(s.mode==='live')desktop.resize(s.key,s.id,cols,rows);});
  trackName(s);
  t.onBell(()=>{if(s!==tab||!document.hasFocus()){s.attention=true;publishSessions();}});
  t.onBinary(data=>{if(s.mode==='live')desktop.input(s.key,s.id,data,true);});
  t.onData(data=>{
    if(s.mode!=='live')return;
    for(let i=0,end;i<data.length;i=end){
      end=Math.min(i+32768,data.length);
      if(end<data.length&&/[\uD800-\uDBFF]/.test(data[end-1]))end--;
      desktop.input(s.key,s.id,data.slice(i,end));
    }
  });
  activate(s);
  if(crt)launch(s);
}

$('new-tab').onclick=$('stack-add').onclick=newTab;
document.querySelector('.close-tab').onclick=()=>{term.focus();desktop.close(tab.key);};
$('open').onclick=async()=>{menu();await desktop.folder();term.focus();};
$('end').onclick=()=>{
  if(tab.mode==='exited')launch(tab);
  else if(tab.mode==='live'){desktop.stop(tab.key);term.focus();}
};
desktop.listen(message=>{
  if(views.includes(message.kind)){
    if($('explorer').open){
      if(message.kind==='clean')$('ex-home').click();
    }else $(message.kind).click();
    return;
  }
  switch(message.kind){
    case 'fullscreen':dismiss();return;
    case 'controls':toggle();return;
    case 'picture':openThemes('gallery');return;
    case 'settings':if(!$('explorer').open){show();$('view-options').click();}return;
    case 'new-tab':newTab();return;
    case 'rename-session':rename(tab);return;
    case 'close-tab':desktop.close(tab.key);return;
    case 'next-tab':cycle(1);return;
    case 'previous-tab':cycle(-1);return;
    case 'all-sessions':openSessions();return;
    case 'focus-session':{
      const target=shells.get(message.tab);
      if(target&&target.id===message.id)activate(target);
      return;
    }
  }
  const s=shells.get(message.tab);
  if(!s)return;
  const t=s.term;
  if(message.kind==='removed'){
    if(message.id!==undefined&&message.id!==s.id)return;
    if(editing===s)renameDialog.close();
    const tabs=[...shells.values()],index=tabs.indexOf(s);
    shells.delete(s.key);
    if(tab===s){
      menu();
      const next=tabs[index-1]||tabs[index+1];
      if(next)activate(next);
      else if(browserDemo){
        // A web page cannot close its host tab. Keep the display attached
        // to an empty terminal until the visitor starts another session.
        s.mode='closed';stack.dismiss();t.reset();s.pane.hidden=true;
        const ended=$('demo-ended');
        ended.oncancel=e=>e.preventDefault();
        $('demo-start').onclick=()=>{
          ended.close();newTab();
          t.dispose();s.pane.remove();$('demo-start').onclick=null;
        };
        ended.showModal();publishSessions();return;
      }
    }
    t.dispose();s.pane.remove();publishSessions();
  }else if(message.kind==='started'){
    s.id=message.id;s.title='';s.folder=info.home?'':leaf(info.cwd);s.reported=false;
    status(s,'live','Shell');
    desktop.resize(s.key,s.id,t.cols,t.rows);
  }else if(message.id===s.id&&message.kind==='data'){
    if((s!==tab||!document.hasFocus())&&!s.unread){s.unread=true;publishSessions();}
    t.write(message.data,()=>desktop.consumed(s.key,message.id,message.data.length));
  }
});
const special={Enter:['Enter',13],Delete:['Delete',46],Return:['Enter',13],Tab:['Tab',9],Esc:['Escape',27],'⌫':['Backspace',8],
  '←':['ArrowLeft',37],'↑':['ArrowUp',38],'→':['ArrowRight',39],'↓':['ArrowDown',40],
  Home:['Home',36],End:['End',35]};
function sendKey(name,light,symbol){
  term.focus();
  if(name==='Set-up'){show();$('explore').click();return;}
  if(name==='No scroll'){
    if(term.buffer.active.viewportY<term.buffer.active.baseY)term.scrollToBottom();
    else term.scrollPages(-1);
    return;
  }
  if(['Ctrl','Command','Shift','Alt','Caps'].includes(name)){
    if(held.has(name))held.delete(name);else held.add(name);
    light(name,held.has(name));
    return;
  }
  // The four Commodore function caps have a second, even-numbered legend.
  const paired=held.has('Shift')&&/^F[2468]$/.test(symbol);
  if(paired)name=symbol;
  const shift=held.has('Shift')&&!paired,ctrl=held.has('Ctrl')||held.has('Command'),alt=held.has('Alt');
  const spec=special[name]??(/^F\d+$/.test(name)?[name,111+Number(name.slice(1))]:null);
  if(tab.mode==='live'){
    const code={'Line feed':'\n',Break:'\x03',Clear:'\x0c','Here is':'ADM-3A'}[name];
    if(code)term.input(code,true);
    else if(spec||ctrl){
      const [key,keyCode]=spec??[name==='Space'?' ':name.toLowerCase(),name==='Space'?32:name.charCodeAt(0)];
      for(const type of ['keydown','keyup'])term.textarea.dispatchEvent(new KeyboardEvent(type,{
        key,keyCode,shiftKey:shift,ctrlKey:ctrl,altKey:alt,bubbles:true,cancelable:true
      }));
    }else{
      const key=name==='Space'?' ':shift&&symbol?symbol:shift!==held.has('Caps')?name:name.toLowerCase();
      term.input((alt?'\x1b':'')+key,true);
    }
  }
  for(const k of ['Shift','Ctrl','Command','Alt']){held.delete(k);light(k,false);}
}

info=await desktop.info();
if(info.startup){
  monitor.value=info.startup.picture.model;
  graphics.checked=info.startup.picture.graphics;
  selectVideo(monitor.value,info.startup.picture);
}
await prepareFonts(info.monaco);
$('folder').textContent=$('folder').title=info.cwd;
$('open').disabled=browserDemo;
stack=sessionStack({
  current:()=>tab,shells,activate,rename,
  expose:()=>{menu();show();},
  busy:()=>menuOpen()||term.hasSelection()||term.modes.mouseTrackingMode!=='none'
});
newTab();
crt=display(term,()=>{
  broken=true;
  for(const el of [monitor,$('display-toggle'),$('explore'),...views.slice(1).map($)])el.disabled=true;
  setView('clean');
  notice('CRT rendering unavailable. The terminal is running in direct text.');
},{monaco:info.monaco,model,focus:()=>setView('focus',true)});
rebuild=keyboard({board,entry:mount,sendKey});
monitor.onchange=()=>loadMachine();
async function loadMachine(requested){
  clearModifiers();term.focus();
  $('explore').disabled=$('display-toggle').disabled=true;
  selectVideo(monitor.value,requested);
  const m=await crt.load(monitor.value);
  if(m){
    if(!info.startup)try{localStorage.setItem('afterlight.machine',m.id);}catch{}
    rebuild(m.id,m.camera);stack.machine(m);fit();$('explore').disabled=$('display-toggle').disabled=false;publishSessions();
  }
}
const current=()=>({model:monitor.value,mode:activeVideo.id,grid:gridPolicy,...crt.tune.snapshot()});
async function apply(s,original){
  if(monitor.value!==s.model){
    monitor.value=s.model;
    // Load a migrated bookmark at its target size in a single resize.
    await loadMachine(s);
    if(broken||monitor.value!==s.model)return;
  }
  // Picture-only changes must leave the responsive Fit window policy intact.
  if(s.model!==original.model||s.mode!==original.mode||s.grid!==original.grid)applyVideo(s.mode,s.grid);
  if(s.model!==original.model||s.color!==original.color||s.choice!==original.choice)crt.tune.apply(s);
  if(document.body.dataset.view==='clean'&&(s.color!==original.color||s.choice!==original.choice))setView('focus');
}
const explore=explorer({crt,monaco:info.monaco,terminal:()=>term,focus:()=>term.focus(),current,apply});
machineCards({crt,monaco:info.monaco,notice,focus:()=>term.focus(),
  ready:()=>!broken&&!$('explore').disabled&&!document.querySelector('dialog[open]'),
  current:()=>({...current(),graphics:graphics.checked,view:document.body.dataset.view}),
  apply:async s=>{
    const original=current();
    if(graphics.checked!==s.graphics)graphics.click();
    await apply(s,original);
    if(!broken&&monitor.value===s.model)setView(s.view);
  }
});
// Local labels and folders never enter the portable PNG record.
const machineDialog=$('machine-dialog'),machineList=$('machine-list');
async function showMachines(saving){
  if(browserDemo||broken||$('explore').disabled)return;
  menu();hide();$('machine-error').textContent='';
  $('machine-save-form').hidden=!saving;machineList.hidden=saving;
  if(saving){$('machine-name').value='';$('machine-folder').checked=false;}
  else{
    machineList.replaceChildren();
    try{
      const items=await desktop.machinesList();
      if(!items.length)machineList.textContent='No saved machines yet.';
      for(const item of items){
        const row=document.createElement('div'),open=document.createElement('button'),remove=document.createElement('button');
        open.type=remove.type='button';open.textContent=item.label+' · '+item.picture.model;
        remove.textContent='Delete';remove.setAttribute('aria-label','Delete '+item.label);
        open.onclick=async()=>{try{if(await desktop.machinesOpen(item.id))machineDialog.close();}
          catch{$('machine-error').textContent='Could not open this machine.';}};
        remove.onclick=async()=>{if(!confirm('Delete saved machine “'+item.label+'”?'))return;
          try{await desktop.machinesDelete(item.id);machineDialog.close();await showMachines(false);}
          catch{$('machine-error').textContent='Could not delete this machine.';}};
        row.append(open,remove);machineList.append(row);
      }
    }catch{$('machine-error').textContent='Could not read the saved machines.';}
  }
  machineDialog.showModal();
  (saving?$('machine-name'):(machineList.querySelector('button')??$('machine-cancel'))).focus();
}
$('save-machine').hidden=$('open-machine').hidden=browserDemo;
$('save-machine').onclick=()=>showMachines(true);
$('open-machine').onclick=()=>showMachines(false);
$('machine-cancel').onclick=()=>machineDialog.close();
machineDialog.addEventListener('close',()=>term.focus());
$('machine-save-form').onsubmit=async event=>{
  event.preventDefault();
  const picture={...current(),graphics:graphics.checked,view:document.body.dataset.view==='clean'?previousCRT:document.body.dataset.view};
  try{
    if(await desktop.machinesSave($('machine-name').value,$('machine-folder').checked,picture))machineDialog.close();
    else $('machine-error').textContent='Enter a name for this machine.';
  }catch{$('machine-error').textContent='Could not save this machine.';}
};
// Only compact labels and state cross the window boundary; never terminal text.
function publishSessions(){
  nameSessions(shells);
  if(editing)$('automatic-name').textContent='Automatic · '+editing.automatic;
  stack?.layout();
  if(browserDemo||!info||!desktop.sessionsPublish)return;
  desktop.sessionsPublish({model:monitor.value,tabs:[...shells.values()].filter(s=>Number.isSafeInteger(s.id)).map(s=>({
    key:s.key,serial:s.id,title:s.title||'',name:s.name,mode:s.mode==='exited'?'exited':s.mode==='live'?'live':'starting',
    active:s===tab,unread:!!s.unread,attention:!!s.attention
  }))});
}
window.addEventListener('focus',()=>{
  if(tab&&(tab.unread||tab.attention)){tab.unread=false;tab.attention=false;publishSessions();}
});
const sessionsDialog=$('sessions-dialog'),sessionsList=$('sessions-list');
let sessionsSnapshot=[];
function renderSessions(){
  const query=$('sessions-search').value.trim().toLocaleLowerCase();
  const focused=document.activeElement?.dataset.session;
  sessionsList.replaceChildren();
  for(const group of sessionsSnapshot){
    const tabs=group.tabs.filter(s=>(group.label+' '+group.model+' '+s.name+' '+s.title+' tab '+s.key).toLocaleLowerCase().includes(query));
    if(!tabs.length)continue;
    const section=document.createElement('section'),heading=document.createElement('div'),image=document.createElement('img');
    const label=document.createElement('strong');
    section.dataset.model=group.model;section.className='session-group';heading.className='session-group-head';
    image.alt='';image.src='../../lib/crt/cabinets/assets/'+group.model+'/room.png';
    label.textContent=group.label;heading.append(image,label);section.append(heading);
    for(const s of tabs){
      const button=document.createElement('button'),name=document.createElement('span'),detail=document.createElement('span');
      button.type='button';button.className='session-entry';
      button.dataset.session=group.id+':'+s.key+':'+s.serial;
      name.textContent=s.name||s.title||'Shell';
      detail.textContent=['Tab '+String(s.key).padStart(2,'0'),s.title!==s.name?s.title:'',s.active?'Active':'',s.unread?'Unread output':'',s.attention?'Bell':'',s.mode==='exited'?'Exited':s.mode==='starting'?'Starting':''].filter(Boolean).join(' · ');
      button.append(name,detail);button.onclick=async()=>{
        const ok=await desktop.sessionsFocus(group.id,s.key,s.serial);
        if(ok)sessionsDialog.close();
        else $('sessions-error').textContent='That session is no longer available.';
      };
      section.append(button);
    }
    sessionsList.append(section);
  }
  if(!sessionsList.children.length)sessionsList.textContent='No matching sessions.';
  if(focused)for(const button of sessionsList.querySelectorAll('button'))if(button.dataset.session===focused){button.focus();break;}
}
async function openSessions(){
  if(browserDemo||document.querySelector('dialog[open]'))return;
  menu();hide();$('sessions-error').textContent='';$('sessions-search').value='';
  sessionsDialog.showModal();$('sessions-search').focus();
  try{sessionsSnapshot=await desktop.sessionsWatch(true);if(sessionsDialog.open)renderSessions();
    else desktop.sessionsWatch(false);}
  catch{$('sessions-error').textContent='Could not load sessions.';}
}
if(!browserDemo)desktop.sessionsListen(snapshot=>{sessionsSnapshot=snapshot;if(sessionsDialog.open)renderSessions();});
$('all-sessions').hidden=browserDemo;
$('all-sessions').onclick=openSessions;
$('sessions-close').onclick=()=>sessionsDialog.close();
$('sessions-search').oninput=renderSessions;
$('sessions-plain').onchange=()=>sessionsDialog.classList.toggle('plain',$('sessions-plain').checked);
sessionsDialog.addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  const buttons=[...sessionsList.querySelectorAll('button')];
  if(!buttons.length)return;
  event.preventDefault();const index=buttons.indexOf(document.activeElement);
  const next=index<0?(event.key==='ArrowDown'?0:buttons.length-1):
    (index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
  buttons[next].focus();
});
sessionsDialog.addEventListener('close',()=>{desktop.sessionsWatch(false);term.focus();});
function openThemes(kind){
  if(broken||$('explore').disabled||$('explorer').open)return;
  menu();hide();explore(kind);
}
$('explore').onclick=()=>openThemes('gallery');
$('display-toggle').onclick=()=>openThemes('layout');
window.addEventListener('pagehide',()=>{
  crt.dispose();
  for(const s of shells.values())s.term.dispose();
},{once:true});
await loadMachine(info.startup?.picture);
if(info.startup&&!broken)crt.tune.apply(info.startup.picture,false);
setView(info.startup?.picture.view??'desk');
info.startup=null;
show(3400);
await launch(tab);
