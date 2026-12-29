import {video} from './video.mjs';
import {cursorVisible} from './cursor.mjs';
import {project} from '../../lib/crt/cabinets/model.mjs';
import {framing} from './camera.mjs';

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const $=key=>document.getElementById('ex-'+key);

// Calling getCell without a scratch cell returns a separate value in xterm.
// Keep only visible, printable cells and their attributes. Never retain a
// buffer line, PTY, selection highlight, scrollback or link target.
export function capture(term){
  const {cols,rows}=term,b=term.buffer.active,top=b.viewportY;
  const lines=Array.from({length:rows},()=>[]);
  const cx=Math.min(cols-1,b.cursorX),cy=b.baseY+b.cursorY-top;
  const showCursor=cursorVisible(term);
  let best=-Infinity,home=[cols/2,rows/2];
  for(let y=0;y<rows;y++){
    const line=b.getLine(top+y);
    if(!line)continue;
    const ink=[];
    let letters=0;
    for(let x=0;x<cols;x++){
      const c=line.getCell(x);
      if(!c||!c.getWidth()||c.isInvisible())continue;
      const text=c.getChars(),cursor=showCursor&&y===cy&&x===cx;
      const print=text&&text!==' ';
      if(!print&&!cursor&&c.isBgDefault()&&!c.isInverse()&&!c.isUnderline()&&!c.isStrikethrough())continue;
      lines[y].push({x,text,span:c.getWidth(),cell:c,cursor});
      if(print||cursor){
        const word=/[\p{L}\p{N}]/u.test(text);
        ink.push({x,word});
      }
    }
    // Aim at a populated run instead of a potentially empty screen centre.
    for(let i=0,j=0;i<ink.length;i++){
      // Favour words over long horizontal rules in full-screen TUIs.
      letters+=ink[i].word;
      while(ink[i].x-ink[j].x>15)letters-=ink[j++].word;
      const score=letters+(i-j)/8-Math.abs(y-rows/2)/rows;
      if(score>best){best=score;home=[(ink[i].x+ink[j].x+1)/2,y+.5];}
    }
  }
  const s=term.getSelectionPosition();
  if(s&&s.end.y>=top&&s.start.y<top+rows){
    const first=Math.max(0,s.start.y-top),last=Math.min(rows-1,s.end.y-top);
    const y=Math.floor((first+last)/2);
    const a=top+y===s.start.y?s.start.x:0,z=top+y===s.end.y?s.end.x:cols;
    const content=lines[y].filter(c=>c.x>=a&&c.x<z);
    const x=content.length?(content[0].x+content.at(-1).x+1)/2:(a+z)/2;
    home=[clamp(x,.5,cols-.5),y+.5];
  }
  return {cols,rows,lines,home};
}

// Window the captured cells into each candidate grid, without wrapping lines.
// Larger grids get padding. Smaller ones can follow the same anchor all the
// way to the last row/column without changing the running shell's geometry.
function offset(at,count,size){
  return count<=size?Math.floor((size-count)/2):-clamp(Math.round(at-size/2),0,count-size);
}
export function placement(v,view){
  const {shot,x,y}=view;
  if(!shot){
    const col=Math.floor(v.cols/2),row=Math.floor(v.rows/2);
    return {col,row,u:col+x,t:row+.5+y};
  }
  const col=offset(x,shot.cols,v.cols),row=offset(y,shot.rows,v.rows);
  return {col,row,u:col+x,t:row+y};
}
export function drawCells(f,shot,col,row,shift){
  for(let j=Math.max(0,-row);j<Math.min(shot.rows,f.v.rows-row);j++){
    for(const c of shot.lines[j]){
      const x=col+c.x+shift;
      if(x>=0&&x+c.span<=f.v.cols)f.cell(x,j+row,c.text,c.span,c.cell,false,c.cursor);
    }
  }
}
function at(edges,n){
  const i=clamp(Math.floor(n),0,edges.length-2);
  return edges[i]+(n-i)*(edges[i+1]-edges[i]);
}
// Project the anchor through the same curved glass as the cabinet. A linear
// approximation alone can put a tightly zoomed edge cell outside the crop.
export function previewCrop(manifest,frame,pos,zoom,aspect){
  const {tube,camera}=manifest,{v}=frame;
  const f=framing(manifest);
  const [width,height]=tube.rasterSize??tube.size;
  const [cx,cy,cz]=tube.center,r=tube.radius;
  const x=(at(frame.x,pos.u)/v.width-.5)*v.span*width;
  const y=(.5-at(frame.y,pos.t)/v.height)*v.span*height;
  const z=cz-r+Math.sqrt(Math.max(0,r*r-x*x-y*y));
  const [u,t]=project([cx+x,cy+y,z],camera);
  const w=f.dx*v.span*12/video(v.model).cols/zoom,h=w*f.ratio/aspect;
  const extent=[w*v.cols*v.width/(f.dx*v.span*v.aw),h*v.rows*v.height/(f.dy*v.span*v.ah)];
  return {crop:[u-w/2,t-h/2,w,h],extent};
}

export function previewNavigation(terminal,redraw){
  const map=$('map'),zoom=$('zoom'),proof=$('proof'),dialog=document.querySelector('#explorer');
  const view={x:0,y:0,zoom:1,shot:null};
  const limit=n=>clamp(n,2**Number(zoom.min),2**Number(zoom.max));
  let drag,dragged,manual=false,coverage=[0,0];
  const overview=document.createElement('canvas');
  overview.width=map.width;overview.height=map.height;
  function paintMap(){
    const s=view.shot;
    if(!s)return;
    const g=overview.getContext('2d');
    g.clearRect(0,0,map.width,map.height);
    g.fillStyle='#a8b7a3';
    const dx=map.width/s.cols,dy=map.height/s.rows;
    s.lines.forEach((line,y)=>{
      for(const c of line)g.fillRect(c.x*dx,(y+.18)*dy,Math.max(1,c.span*dx-.8),dy*.64);
    });
  }
  function mark(){
    const s=view.shot;
    if(!s)return;
    // Measure the tightest crop at 1×. When every tile can fit the whole
    // terminal, zooming out should reveal it all, even from a corner.
    const canvases=[proof,...dialog.querySelectorAll('.tile canvas')];
    coverage=[0,1].map(i=>view.zoom*Math.min(...canvases.map(c=>c.extent?.[i]??0)));
    const g=map.getContext('2d');
    const [cols,rows]=proof.extent??[12,4];
    const w=map.width*cols/s.cols,h=map.height*rows/s.rows;
    const x=map.width*view.x/s.cols,y=map.height*view.y/s.rows;
    g.clearRect(0,0,map.width,map.height);g.drawImage(overview,0,0);
    g.fillStyle='#f2c68655';g.strokeStyle='#ffcf80';g.lineWidth=3;
    g.fillRect(x-w/2,y-h/2,w,h);g.strokeRect(x-w/2,y-h/2,w,h);
  }
  function move(x,y,level=view.zoom){
    const s=view.shot;
    view.zoom=limit(level);
    function centre(n,count,span){
      const edge=clamp(span/view.zoom-count/2,.5,count/2);
      return clamp(n,edge,count-edge);
    }
    view.x=s?centre(x,s.cols,coverage[0]):clamp(x,-12,12);
    view.y=s?centre(y,s.rows,coverage[1]):clamp(y,-2,2);
    zoom.value=Math.log2(view.zoom);
    $('level').textContent=Number(view.zoom.toFixed(2))+'×';
    zoom.setAttribute('aria-valuetext',$('level').textContent);
    redraw();
  }
  function home(){
    manual=false;
    const s=view.shot;
    if(s)move(...s.home,.62);
    else move(0,0,1);
  }
  function clear(){
    view.shot=null;drag=null;dragged=null;coverage=[0,0];
    for(const c of [map,overview,proof,...dialog.querySelectorAll('.tile canvas')]){
      c.getContext('2d').clearRect(0,0,c.width,c.height);
    }
    $('terminal').setAttribute('aria-pressed','false');
    $('demo').setAttribute('aria-pressed','true');
    $('snapshot').hidden=true;$('edit').hidden=false;
  }
  function take(keep){
    const next=capture(terminal());
    view.shot=next;
    $('terminal').setAttribute('aria-pressed','true');
    $('demo').setAttribute('aria-pressed','false');
    $('snapshot').hidden=false;$('edit').hidden=true;
    paintMap();
    if(keep)move(view.x,view.y);else home();
  }
  $('terminal').onclick=()=>{if(!view.shot)take(false);};
  $('refresh').onclick=()=>take(true);
  $('demo').onclick=()=>{if(view.shot){clear();home();}};
  $('home').onclick=home;
  map.onkeydown=e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(!delta)return;
    e.preventDefault();
    const step=e.shiftKey?5:1;
    move(view.x+step*delta[0],view.y+step*delta[1]);
  };
  dialog.addEventListener('keydown',e=>{
    if(!e.metaKey||!['=','+','-','0'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='0')return home();
    manual=true;move(view.x,view.y,view.zoom*2**(e.key==='-'?-.25:.25));
  });
  zoom.oninput=()=>{manual=true;move(view.x,view.y,2**Number(zoom.value));};
  function point(e,box){
    return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height];
  }
  function pan(e){
    const [u,t]=point(e,drag.box);
    const {x,y,start,extent}=drag;
    if(drag.target===map){
      move(u*view.shot.cols,t*view.shot.rows);
    }else{
      if(!drag.moved&&Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<4)return;
      drag.moved=true;
      const [a,b]=point(start,drag.box);
      move(x+(a-u)*extent[0],y+(b-t)*extent[1]);
    }
  }
  dialog.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    const target=e.target;
    if(target!==map&&!target.extent)return;
    drag={target,start:e,x:view.x,y:view.y,box:target.getBoundingClientRect(),extent:target.extent};
    target.setPointerCapture(e.pointerId);
    if(target===map)pan(e);
  });
  dialog.addEventListener('pointermove',e=>{
    if(drag?.start.pointerId===e.pointerId)pan(e);
  });
  function release(e){
    if(drag?.start.pointerId===e.pointerId){
      dragged=drag.moved?drag.target:null;
      drag=null;
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])dialog.addEventListener(name,release);
  dialog.addEventListener('click',e=>{
    if(dragged&&e.target===dragged&&e.detail){
      e.preventDefault();e.stopPropagation();
    }
    dragged=null;
  },true);
  dialog.addEventListener('wheel',e=>{
    const target=e.target;
    if(!target.extent)return;
    // Leave ordinary scrolling available for reaching further saved themes.
    const gallery=target.closest('.gallery');
    if(gallery&&gallery.scrollHeight>gallery.clientHeight&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey)return;
    e.preventDefault();
    const [cols,rows]=target.extent;
    const box=target.getBoundingClientRect();
    if(e.altKey||e.shiftKey){
      move(view.x+(e.deltaX||(e.shiftKey?e.deltaY:0))*cols/box.width,
        view.y+(e.shiftKey?0:e.deltaY)*rows/box.height);
      return;
    }
    const [u,t]=point(e,box);
    const level=limit(view.zoom*Math.exp(-e.deltaY*(e.ctrlKey ? .012 : .003)));
    const k=1-view.zoom/level;
    manual=true;move(view.x+(u-.5)*cols*k,view.y+(t-.5)*rows*k,level);
  },{passive:false});
  return {view,clear,home,mark,auto(level){
    if(!view.shot&&!manual)move(view.x,view.y,level);
  }};
}
