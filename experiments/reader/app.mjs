import {choices,drawer} from '../ui/controls.mjs';
import {markdown} from './markdown.mjs';
import {MonitorReader} from './monitor.mjs';
import {LOOKS,READING_RECTS,readingResolution} from './looks.mjs';
const $=id=>document.getElementById(id),article=$('document'),pane=$('scroll');
let source='',title='',hasDocument=false,look=LOOKS[8],renderer=null,ready=false,native=false,broken=false,layout=[],rules=[],dirty=true,frame=0,matches=[],matchIndex=-1,loadID=0,lookID=0,resolution=null;
const raster=document.createElement('canvas'),ctx=raster.getContext('2d',{willReadFrequently:true});
const isMac=/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent);$('find-shortcut').textContent=isMac?'⌘ F':'Ctrl F';
let noticeTimer;function status(text,notify=false){$('status').textContent=text;if(notify){clearTimeout(noticeTimer);$('notice').textContent=text;$('notice').hidden=false;noticeTimer=setTimeout(()=>$('notice').hidden=true,6000);}}
const params=()=>Object.fromEntries(['size','brightness','focus','spread','room','glass','bandwidth'].map(k=>[k,+$(k).value]).concat([['signal',$('signal').value]]));
function setNative(value){native=value;document.body.classList.toggle('gpu',!native&&ready);document.body.classList.toggle('native',native);$('clear').setAttribute('aria-pressed',native);$('clear').textContent=native?'Restore CRT':'Native text';dirty=true;requestDraw();}
async function chooseLook(id){++lookID;native=false;look=LOOKS.find(p=>p.id===id);ready=false;document.body.classList.remove('gpu');
 $('monitor').dataset.cabinet=look.cabinet;$('monitor').classList.toggle('simple',['dark','silver'].includes(look.cabinet));const rect=READING_RECTS[look.cabinet];for(const [i,key] of ['rx','ry','rw','rh'].entries())$('monitor').style.setProperty('--'+key,rect[i]*100+'%');
 document.documentElement.style.setProperty('--page-ink',look.ink);document.documentElement.style.setProperty('--page-accent',look.accent);document.documentElement.style.setProperty('--page-background',look.background??'#000');document.documentElement.style.setProperty('--page-font',{mono:'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',serif:'Georgia, serif',sans:'system-ui, sans-serif'}[look.font]);
 for(const k of ['size','brightness','focus','spread','room','glass'])$(k).value=look[k];$('signal').value=look.signal;$('bandwidth').value=1.1;syncControls();$('look-description').textContent=look.name+' · '+look.era+' inspired';document.querySelectorAll('[data-look]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===id));
 await prepareRenderer();
}
function desiredResolution(){return readingResolution(look,$('resolution').value,$('surface').getBoundingClientRect().width);}
async function prepareRenderer(){const version=++lookID,wasNative=native;resolution=desiredResolution();$('resolution-info').textContent=resolution.tier[0].toUpperCase()+resolution.tier.slice(1)+' · '+resolution.width+' × '+resolution.height;ready=false;document.body.classList.remove('gpu');scaleType();
 try{if(!broken){if(renderer&&(renderer.w!==resolution.width||renderer.h!==resolution.height)){renderer.dispose();renderer=null;}const configured={...look,width:resolution.width,height:resolution.height};renderer??=new MonitorReader($('screen'),configured);await renderer.setLook(configured);if(version!==lookID)return;raster.width=renderer.w;raster.height=renderer.h;ready=true;setNative(wasNative);status('GPU signal and phosphor · selectable native document');}else setNative(true);}
 catch(e){if(version!==lookID)return;broken=true;setNative(true);status('Native text remains available. '+e.message,true);}
 if(version===lookID)measure();
}

function syncControls(){for(const k of ['size','brightness','focus','spread','room','glass','bandwidth'])$(k+'-value').value=k==='size'?Math.round(+$(k).value/23*100)+'%':k==='bandwidth'?Number($(k).value).toFixed(1)+' MHz':Math.round(+$(k).value*100)+'%';scaleType();$('monitor').style.setProperty('--glass',+$('glass').value*3);$('monitor').style.setProperty('--room',$('room').value);$('bandwidth').disabled=$('signal').value==='rgb';$('signal').dispatchEvent(new Event('sync'));}
// Keep each letter's footprint in the source raster stable as the monitor grows.
function scaleType(){const scale=Math.max(.85,$('surface').getBoundingClientRect().width/(resolution?.typeWidth??600));article.style.fontSize=(+$('size').value*scale)+'px';$('surface').style.setProperty('--reading-scale',scale);}
function rebuild(){article.innerHTML=markdown(source).html;hasDocument=true;article.hidden=false;$('idle').hidden=true;$('filename').textContent=title;document.title=title+' · Afterlight';pane.scrollTop=0;closeFind();$('search').value='';search(false);}
function showDocument(text,name){source=text;title=name;rebuild();status('Opened '+name+' · stays in this browser');}
function measure(){
  if(!resolution||desiredResolution().tier!==resolution.tier){prepareRenderer();return;}scaleType();
  const root=hasDocument?article:$('idle-copy');if(!root.childNodes.length)return;
  const pr=pane.getBoundingClientRect(), scroll=hasDocument?pane.scrollTop:0;layout=[];rules=[];
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode;if(!node.textContent.trim())continue;
    const el=node.parentElement, style=getComputedStyle(el), size=parseFloat(style.fontSize);
    const font=`${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    const range=document.createRange();
    for(const m of node.textContent.matchAll(/\S+/g)){
      range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);
      const rects=range.getClientRects();
      const add=(text,r)=>layout.push({text,x:r.x-pr.x,y:r.y-pr.y+scroll,w:r.width,h:r.height,size,font,color:style.color,link:!!el.closest('a'),mark:el.closest('mark')?.classList.contains('current')?'current':el.closest('mark')?'match':null});
      if(rects.length===1)add(m[0],rects[0]);
      else for(let j=0;j<m[0].length;j++){range.setStart(node,m.index+j);range.setEnd(node,m.index+j+1);add(m[0][j],range.getBoundingClientRect());}
    }
  }
  for(const el of root.querySelectorAll('hr,blockquote,pre,td,th,li')){
    const r=el.getBoundingClientRect(), x=r.x-pr.x,y=r.y-pr.y+scroll;
    if(el.matches('li')){const ordered=el.parentElement.tagName==='OL';rules.push({text:ordered?(Array.from(el.parentElement.children).indexOf(el)+1)+'.':'•',x:x-22,y:y+parseFloat(getComputedStyle(el).fontSize)*1.1});}
    else rules.push({x,y,w:el.matches('hr,td,th')?r.width:1,h:el.matches('hr,td,th')?1:r.height,bottom:el.matches('td,th')?r.height:0});
  }
  dirty=true;requestDraw();
}
function upload(){const rect=$('surface').getBoundingClientRect();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=look.background??'#000';ctx.fillRect(0,0,raster.width,raster.height);ctx.scale(raster.width/rect.width,raster.height/rect.height);const scroll=hasDocument?pane.scrollTop:0;
 for(const item of layout){const y=item.y-scroll;if(y+item.h<0||y>rect.height)continue;if(item.mark){ctx.fillStyle=item.mark==='current'?'#596747':'#303b2c';ctx.fillRect(item.x,y,item.w,item.h);}ctx.font=item.font;ctx.fillStyle=item.color;const descent=ctx.measureText(item.text).fontBoundingBoxDescent??item.size*.2;ctx.fillText(item.text,item.x,y+item.h-descent);if(item.link)ctx.fillRect(item.x,y+item.h,item.w,1);}
 ctx.fillStyle=look.accent;ctx.font='16px '+getComputedStyle(article).fontFamily;for(const r of rules){const y=r.y-scroll;if(y+(r.h||30)<0||y>rect.height)continue;if(r.text)ctx.fillText(r.text,r.x,y);else ctx.fillRect(r.x,y+(r.bottom||0),r.w,r.h);}
 renderer.upload(ctx.getImageData(0,0,raster.width,raster.height).data);dirty=false;
}
function draw(){frame=0;if(document.hidden||native||!ready)return;try{if(dirty)upload();renderer.draw(params());}catch(e){broken=true;setNative(true);status('Native text remains available. '+e.message,true);}}
function requestDraw(){if(!frame&&ready&&!native&&!document.hidden)frame=requestAnimationFrame(draw);}
function closeFind(){$('find').hidden=true;pane.style.scrollPaddingTop='0px';}
function openFind(){if(!hasDocument)return;$('find').hidden=false;pane.style.scrollPaddingTop='58px';$('search').focus();$('search').select();}
$('find').onsubmit=e=>{e.preventDefault();moveMatch(1);};$('search').oninput=()=>search();$('search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();moveMatch(e.shiftKey?-1:1);}};$('next').onclick=()=>moveMatch(1);$('previous').onclick=()=>moveMatch(-1);$('close-find').onclick=()=>{closeFind();pane.focus();};
$('browse').onclick=$('open').onclick=()=>$('file').click();$('paste').onclick=$('edit').onclick=()=>{$('source').value=source;$('editor').showModal();};
$('apply').onclick=()=>{if($('source').value.length>300000){status('Please use a document smaller than 300,000 characters.',true);return;}++loadID;$('editor').close();showDocument($('source').value,'Your document');};
$('empty').onclick=()=>{++loadID;source='';title='';hasDocument=false;article.replaceChildren();article.hidden=true;$('idle').hidden=false;$('filename').textContent='';$('search').value='';matches=[];closeFind();document.title='Afterlight · A reading room';pane.scrollTop=0;measure();};
$('sample').onclick=async()=>{const id=++loadID;try{const r=await fetch('welcome.md');if(!r.ok)throw Error('Sample unavailable.');const text=await r.text();if(id===loadID)showDocument(text,'A little light to read by');}catch(e){status(e.message,true);}};
async function openFile(file,count=1){if(!file)return;const id=++loadID;try{if(!/\.(md|markdown|txt)$/i.test(file.name))throw Error('Choose a Markdown or plain text file.');if(file.size>300000)throw Error('Choose a file smaller than 300 KB.');const text=await file.text();if(id!==loadID)return;showDocument(text,file.name);if(count>1)status('Opened the first file in your drop.',true);}catch(e){if(id===loadID)status(e.message,true);}}
$('file').onchange=()=>{openFile($('file').files[0]);$('file').value='';};
let dragDepth=0;const hasFiles=e=>Array.from(e.dataTransfer?.types||[]).includes('Files');function clearDrop(){dragDepth=0;document.body.classList.remove('dragging');}
window.addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();dragDepth++;document.body.classList.add('dragging');});window.addEventListener('dragover',e=>{if(!hasFiles(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';});window.addEventListener('dragleave',e=>{if(!hasFiles(e))return;dragDepth=Math.max(0,dragDepth-1);if(!dragDepth)clearDrop();});window.addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();clearDrop();const files=Array.from(e.dataTransfer.files);if($('editor').open)$('editor').close();openFile(files[0],files.length);});window.addEventListener('dragend',clearDrop);window.addEventListener('blur',clearDrop);
for(const p of LOOKS){const b=document.createElement('button');b.type='button';b.dataset.look=p.id;b.style.setProperty('--swatch',p.accent);b.setAttribute('aria-label',p.name+' · '+p.era+' inspired');b.innerHTML='<span class="number">'+String(LOOKS.indexOf(p)+1).padStart(2,'0')+'</span><span class="name">'+p.name+'</span>';b.onclick=()=>chooseLook(p.id);$('looks').append(b);}
for(const id of ['size','brightness','focus','spread','room','glass','bandwidth'])$(id).oninput=()=>{syncControls();if(id==='size')measure();else requestDraw();};$('resolution').onchange=()=>prepareRenderer();$('signal').onchange=()=>{syncControls();requestDraw();};$('clear').onclick=()=>{if(broken){status('Reload to restore graphics. Native text remains available.',true);return;}setNative(!native);};$('reset').onclick=()=>chooseLook(look.id);
pane.addEventListener('scroll',()=>{dirty=true;requestDraw();},{passive:true});document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'&&!$('editor').open){e.preventDefault();openFind();}if(e.key==='Escape'&&!$('find').hidden){e.preventDefault();closeFind();pane.focus();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){dirty=true;requestDraw();}});$('screen').addEventListener('webglcontextlost',e=>{e.preventDefault();broken=true;setNative(true);status('Graphics context lost. Your document remains selectable; reload to restore CRT rendering.',true);});
let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(measure,80);}).observe($('surface'));
choices();drawer();await document.fonts.ready;await chooseLook('afterlight');
function search(jump=true){
  for(const mark of article.querySelectorAll('mark'))mark.replaceWith(...mark.childNodes);article.normalize();matches=[];matchIndex=-1;
  const query=$('search').value.toLocaleLowerCase();
  if(query)for(const block of [...article.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,th,td')].filter(b=>!b.querySelector('p,li,blockquote,pre,th,td'))){
    const text=block.textContent.toLocaleLowerCase(),hits=[];let from=0,index;
    while((index=text.indexOf(query,from))!==-1){const group=[];hits.push({a:index,b:index+query.length,group});matches.push(group);from=index+query.length;}
    if(!hits.length)continue;
    const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT),nodes=[];let offset=0;
    while(walker.nextNode()){const node=walker.currentNode;nodes.push({node,offset});offset+=node.textContent.length;}
    for(const {node,offset} of nodes){const value=node.textContent,fragment=document.createDocumentFragment();let cursor=0;
      for(const hit of hits){const a=Math.max(0,hit.a-offset),b=Math.min(value.length,hit.b-offset);if(b<=a)continue;
        fragment.append(value.slice(cursor,a));const mark=document.createElement('mark');mark.textContent=value.slice(a,b);fragment.append(mark);hit.group.push(mark);cursor=b;
      }
      if(cursor){fragment.append(value.slice(cursor));node.replaceWith(fragment);}
    }
  }
  $('matches').textContent=query?(matches.length?`${matches.length} matches`:'No matches'):'';
  if(jump&&matches.length)moveMatch(1);else measure();
}
function moveMatch(direction){if(!matches.length)return;matches[matchIndex]?.forEach(m=>m.classList.remove('current'));matchIndex=(matchIndex+direction+matches.length)%matches.length;matches[matchIndex].forEach(m=>m.classList.add('current'));matches[matchIndex][0].scrollIntoView({block:'center'});$('matches').textContent=`${matchIndex+1} / ${matches.length}`;measure();}
