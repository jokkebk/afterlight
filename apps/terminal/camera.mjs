import {project} from '../../lib/crt/cabinets/model.mjs';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function framing({tube,camera:c}){
  const [x,y,z]=tube.center,[width,height]=tube.rasterSize??tube.size;
  const [cx,cy]=project(tube.center,c),k=c.distance/(c.distance-z);
  const dx=k*width/c.viewWidth,dy=k*height/c.viewHeight;
  const ratio=c.viewWidth/c.viewHeight;
  let mid=cy,span=dy;
  if(tube.rasterSize){
    const r=tube.radius;
    const depth=a=>z+Math.sqrt(r*r-a*a-height*height/4)-r;
    const top=project([x,y+height/2,depth(width/2)],c)[1];
    const bottom=project([x,y-height/2,depth(0)],c)[1];
    mid=(top+bottom)/2;span=bottom-top;
  }
  return {cx,cy,dx,dy,ratio,mid,span,fit:tube.rasterSize ? .966 : 1.025};
}

export function loupe(area,layout,focus){
  const slider=document.querySelector('#zoom'),label=document.querySelector('#zoom-label');
  const view=()=>document.body.dataset.view;
  let zoom=1,panX=0,panY=0,last,drag,frame;
  const supported=()=>['desk','tube','focus'].includes(view())&&!document.querySelector('dialog[open]');
  function request(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;layout();});
  }
  function move(x,y){
    if(!last)return;
    panX+=x/last.w;panY+=y/last.h;request();
  }
  function scale(next,x=0,y=0){
    if(!supported())return;
    if(view()!=='focus')focus();
    next=clamp(next,1,16);
    const k=next/zoom;
    if(last){
      panX+=x*(1-k)/(last.w*k);
      panY+=y*(1-k)/(last.h*k);
    }
    zoom=next;
    if(zoom===1)panX=panY=0;
    request();
  }
  function reset(){
    zoom=1;panX=panY=0;last=null;
    slider.value=0;label.textContent='1×';
    request();
  }
  slider.oninput=()=>scale(2**Number(slider.value));
  document.querySelector('#recenter').onclick=reset;
  window.addEventListener('keydown',e=>{
    if(!supported()||!e.metaKey||!['=','+','-'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    scale(zoom*2**(e.key==='-'?-.25:.25));
  },true);
  window.addEventListener('wheel',e=>{
    if(!supported()||!area.contains(e.target))return;
    if(e.ctrlKey||e.metaKey){
      const b=area.getBoundingClientRect();
      e.preventDefault();e.stopImmediatePropagation();
      scale(zoom*Math.exp(-clamp(e.deltaY*(e.ctrlKey ? .012 : .004),-.65,.65)),
        e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2);
    }else if(view()==='focus'&&zoom>1&&e.altKey){
      e.preventDefault();e.stopImmediatePropagation();
      move(-e.deltaX,-e.deltaY);
    }
  },{capture:true,passive:false});
  area.addEventListener('pointerdown',e=>{
    if(view()!=='focus'||zoom===1||!(e.button===1||e.altKey&&e.button===0))return;
    e.preventDefault();e.stopPropagation();
    area.setPointerCapture(e.pointerId);
    drag=e;area.classList.add('panning');
  },true);
  area.addEventListener('pointermove',e=>{
    if(drag?.pointerId!==e.pointerId)return;
    move(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e;
  });
  area.addEventListener('lostpointercapture',()=>{drag=null;area.classList.remove('panning');});
  return {reset,place(stage,w,h,f){
    slider.value=Math.log2(zoom);
    label.textContent=Number(zoom.toFixed(2))+'×';
    const sw=Math.min(w/f.dx,h*f.ratio/f.span)*f.fit*zoom,sh=sw/f.ratio;
    // Keep an edge in reach even where the glass bows away from the viewer.
    const limit=(v,span,size,available)=>{
      const bound=Math.max(0,span/2-.45*available/size);
      return zoom===1?0:clamp(v,-bound,bound);
    };
    panX=limit(panX,f.dx,sw,w);panY=limit(panY,f.span,sh,h);
    last={w:sw,h:sh};
    Object.assign(stage.style,{width:sw+'px',left:w/2+(panX-f.cx)*sw+'px',
      top:h/2+(panY-f.mid)*sh+'px'});
  }};
}
