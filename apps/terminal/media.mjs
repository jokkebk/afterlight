// A small, static still life. Front planes stay parallel to the cabinet face.
// Depth edges meet at the cabinet camera's vanishing point. All dimensions below
// are in a 180-unit wide drawing space, including the returned button insets.
const materials={
  'commodore-1702':{width:111,top:0,foot:1,depth:68},
  'mac-128k':{width:103,top:52,foot:21,depth:26},
  'ibm-5153':{width:136,top:76,foot:14,depth:18},
  'dec-vt100':{width:126,top:21,foot:10,depth:39},
  'adm-3a':{width:117,top:12,foot:9,depth:42},
  'aster-73':{width:145,top:32,foot:21,depth:29},
  'terminal-74':{width:122,top:9,foot:10,depth:53}
};
export function dimensions(model,width,pitch,count){
  const m=materials[model];
  return {width,pitch,count,top:m.top*width/180,height:(m.top+m.foot)*width/180+pitch*count};
}

export function deskSpace({id,frontSize,camera},picture,viewport,wasVisible){
  const {viewWidth,viewHeight,distance,eyeY=0,aimY=0}=camera;
  const scale=picture.width/viewWidth,mid=picture.left+picture.width/2;
  const left=id==='adm-3a',sign=left?-1:1;
  // Leave the ADM's separate number pad and the VT's coiled lead clear.
  const baseline=picture.top+picture.height*(left ? .877 : id==='dec-vt100' ? .933 : .982);
  const half=Math.max(frontSize[0]*scale/2,picture.width*.47);
  const {width:mm,depth}=materials[id];
  const room=(left?mid-viewport.left:viewport.right-mid)-half;
  const gap=Math.max(12,picture.width*.034);
  // Reserve the inside wall as well as a few pixels of pull-out travel.
  const side=(half+gap)*depth/(distance*scale*180/mm);
  const width=Math.floor(Math.min(246,Math.max(146,mm*scale),room-gap-20-side));
  if(width<(wasVisible?134:143))return;
  const pitch=Math.max(23,Math.min(34,Math.round(picture.height*.047)));
  const x=Math.round(mid+sign*(half+gap+side)-(left?width:0));
  const eye=picture.top+(.5-(eyeY-aimY)/viewHeight)*picture.height;
  const limit=Math.min(picture.height*.55,baseline-viewport.top-48);
  const max=Math.min(6,Math.floor((limit-dimensions(id,width,pitch,0).height)/pitch));
  if(max<2)return;
  return {x,baseline:Math.round(baseline),width,pitch,max,
    vx:mid-x,vy:eye-baseline,focal:distance*scale};
}

export function paint(canvas,id,layout,rows){
  const {width,height,pitch,vx,vy,focal}=layout;
  const {top,depth}=materials[id];
  const scale=width/180,H=height/scale,p=pitch/scale,N=rows.length;
  const dpr=window.devicePixelRatio||1;
  const pad=64;
  canvas.width=Math.ceil((width+2*pad)*dpr);
  canvas.height=Math.ceil((height+2*pad)*dpr);
  canvas.style.cssText=`top:-${pad}px;left:-${pad}px;width:${canvas.width/dpr}px;height:${canvas.height/dpr}px`;
  const c=canvas.getContext('2d');
  c.scale(dpr,dpr);c.translate(pad,pad);c.scale(scale,scale);
  const X=vx/scale,Y=H+vy/scale;
  const inset=[];
  function back(x,y,z=depth){
    const t=z*scale/(focal+z*scale);
    return [x+(X-x)*t,y+(Y-y)*t];
  }
  function grad(x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((f,i)=>g.addColorStop(i/(colors.length-1),f));
    return g;
  }
  const vertical=(y,h,...colors)=>grad(0,y,0,y+h,...colors);
  const horizontal=(x,w,...colors)=>grad(x,0,x+w,0,...colors);
  function fill(color,line,weight=.65){
    c.fillStyle=color;c.fill();
    if(line){c.lineWidth=weight;c.strokeStyle=line;c.stroke();}
  }
  function box(x,y,w,h,r,...style){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(...style);
  }
  function poly(points,...style){
    c.beginPath();for(const a of points)c.lineTo(...a);c.closePath();fill(...style);
  }
  function ring(x,y,r,...style){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);fill(...style);
  }
  function legend(x,y,text,color,size=6){
    c.fillStyle=color;c.font='bold '+size+'px Arial';c.fillText(text,x,y);
  }
  function screw(x,y,r=2){
    ring(x,y,r+.65,'#171613','#ffffff62');
    ring(x,y,r,vertical(y-r,2*r,'#e6dfc9','#716e65','#393938'));
    box(x-r*.74,y-.38,1.48*r,.8,.2,'#191919');
  }
  function shell(x,y,w,h,z,lid,side,face,r=2){
    const farL=back(x,y,z),farR=back(x+w,y,z);
    if(Y<y)poly([farL,farR,[x+w,y+1],[x,y+1]],lid,'#ffffff3b');
    const a=X<0?x:x+w;
    poly([[a,y],back(a,y,z),back(a,y+h,z),[a,y+h]],side,'#100d0b93');
    box(x,y,w,h,r,face,'#100f0ecc');
    box(x+r,y+.5,w-2*r,1,.4,'#ffffef69');
  }
  const ivory=horizontal(0,180,'#c9bda4','#f3e8d0','#d3c7b1','#b2a898');
  const steel=horizontal(0,180,'#646665','#a6aaa6','#858988','#464c4c');
  const alloy=horizontal(0,180,'#979791','#edece5','#b4b1a6','#797a77');
  const black=vertical(0,H,'#41403c','#222322','#161616');
  const red='#c35127',ink='#242424',paper='#ded6bd';
  const swatches=['#ad4127','#2d7286','#b68b2a','#638658','#785379','#a85a37'];
  const rainbow=['#9f3635','#e16d31','#e9b33c','#69994a','#34849a','#6a5282'];
  // Two footprints keep the contact line crisp even in a dim room.
  for(const [blur,y,w,a] of [[9,H+3,202,.65],[2,H,181,.86]]){
    c.save();c.filter='blur('+blur*scale*dpr+'px)';
    c.beginPath();c.ellipse(87,y,w/2,blur+1,0,0,2*Math.PI);fill('rgba(7,4,2,'+a+')');c.restore();
  }
  if(id==='commodore-1702'){
    rows.forEach(({active,key},i)=>{
      const x=active?5:0,y=i*p,w=active?182:180;
      const far=back(x,y,depth);
      shell(x,y,w,p-.4,depth,grad(...far,x,y,'#73716b','#292b29','#575751'),
        vertical(y,p,'#62645f','#242623','#171814'),vertical(y,p,'#8b8b80','#343631','#1b1b19','#494a45'),2);
      if(!i&&far[1]<-2){
        // Recessed ferric tape under the clear lid, in the same projection.
        c.save();c.transform(1,0,(x-far[0])/110,-far[1]/110,x,0);
        box(6,-103,w-19,97,5,'#272825','#eee8d295',1.8);
        box(14,-94,w-35,65,4,'#bab49e');
        box(14,-91,w-35,8,1,red);
        box(20,-66,w-47,28,12,'#322f2c');
        for(const a of [51,121]){
          ring(a,-52,21,'#141514');ring(a,-52,12,'#dbd5c1');ring(a,-52,7,ink);
          for(let t=0;t<6;t++)ring(a+7*Math.cos(t*1.047),-52+7*Math.sin(t*1.047),2,'#e6dfc8');
        }
        for(const a of [11,157])for(const b of [-98,-12])screw(a,b,2);
        box(0,-106,w-8,106,4,grad(0,-88,173,0,'#ffffff08','#ffffff44','#ffffff00','#dadaca28'));
        c.restore();
      }
      box(x+5,y+2,w-11,p-5,1.2,vertical(y,p,'#b2aa90','#f1e9d4','#ddd5bd','#a9a492'));
      box(x+7,y+3,22,p-7,.6,swatches[(key-1)%6]);
      for(let j=0;j<4;j++)box(x+w-13-j*3,y+2,3,p-5,0,rainbow[j]);
      for(const a of [x+2,x+w-5])box(a,y+3,1.4,p-6,.5,'#ffffff65');
      box(x+4,y+p-2,w-8,.7,0,'#ffffff6b');
      inset.push([x+7,x+35,180-x-w+28]);
    });
  }else if(id==='mac-128k'||id==='ibm-5153'){
    const mac=id==='mac-128k';
    const rack=mac?horizontal(0,180,'#49555c','#7d898f','#55606a','#363c43'):black;
    shell(0,top-5,180,H-top+5,depth,steel,'#323332',rack);
    box(4,top-3,172,H-top-6,2,'#141413','#ffffff57');
    const selected=rows.find(s=>s.active);
    for(let i=0;i<N;i++){
      const {active,key}=rows[i],y=top+i*p,x=active?11:8;
      const a=active?-1:3;
      if(!i&&mac){
        const body='#384756';
        poly([[x,a],[x+151,a],[x+160,a+9],[x+160,y+p],[x,y+p]],
          vertical(a,top+p,body,'#222327'),'#0b0c0c',1.2);
        box(x+1,a+1,149,1,0,'#ffffff40');
        box(x+28,a+2,102,40,2,'#18191c','#777975');
        box(x+40,a+1,82,40,2,horizontal(x+40,82,'#a4a5a1','#f5f4ed','#a9aaa9','#dfdfd9','#858988'),'#383b3c');
        box(x+98,a+5,16,31,1,'#222326','#ffffffb0');
        for(let j=0;j<6;j++)box(x+49,a+28+j,10,1,0,rainbow[[3,2,1,0,5,4][j]]);
        legend(x+62,a+34,'400K','#474c50');
        box(x+6,a+6,10,8,1,'#1c1c1c','#72726d');
        box(x+133,a+9,16,6,1,swatches[(selected.key-1)%6]);
      }else if(!i){
        box(x,a,160,top+p,2.5,vertical(a,top,'#444541','#191a1a','#303130'),'#100f0f');
        box(x+6,a+5,87,20,1,'#dfded2');
        for(let j=0;j<3;j++)box(x+9,a+8+j*4,78,2,0,['#25659b','#508bbc','#8ea8bb'][j]);
        legend(x+101,a+16,'DS / DD','#b8b9b1',7);
        ring(x+80,a+73,24,'#171818','#585856');
        ring(x+80,a+73,19,alloy);ring(x+80,a+73,15,'#151616');
        ring(x+55,a+56,3,'#0e0e0f','#777974');
        box(x+154,a+28,7,11,0,'#100f0d');
      }
      box(x,y-2,160,p+2,1,active?'#395774':'#282927');
      if(mac){
        box(x+8,y-2,144,p+2,2,vertical(y-2,p+2,'#d7cdb5','#f6f1df','#d3cbb6'));
        box(x+8,y-2,144,2,0,swatches[(key-1)%6]);
      }else{
        poly([[x-2,y-5],[x+37,y-5],[x+43,y-1],[x+104,y-1],[x+109,y-4],[x+162,y-4],[x+162,y+p],[x-2,y+p]],
          vertical(y-8,p+8,'#faf9ef','#e1dfd4','#bbb9af'),'#767369');
        box(x+111,y-3,49,2.4,0,active?'#ba4c29':'#316697');
        box(x+3,y+p-2,151,1,0,'#718191');
      }
      box(x+10,y+1,21,p-6,1,mac?swatches[(key-1)%6]:'#234e7c');
      inset.push([x+10,x+36,33-x]);
    }
    const lip=top+N*p;
    box(0,lip-1,180,H-lip,3,rack,'#1a1b1c');
    box(3,lip,174,1,0,'#ffffff84');
    if(mac){
      box(61,lip+3,58,11,2,'#33373a','#939a99');
      box(64,lip+4,52,8,1,paper);
      legend(70,lip+10,'D I S K S',ink,6);
      for(let j=0;j<6;j++)box(102+j*2,lip+4,2,8,0,rainbow[j]);
    }else for(let j=0;j<3;j++)box(12,lip+2+j*2.7,156,1,0,'#777671');
  }
  else if(id==='aster-73'){
    shell(0,top-5,180,H-top+5,depth,alloy,'#454039',steel);
    box(4,top-4,172,H-top-3,1,'#221d17');
    rows.forEach(({active,key},i)=>{
      const x=active?10:6,y=top+i*p,a=i?y-2:1;
      poly([[x,a+6],[x+7,a],[x+164,a],[x+164,y+p],[x,y+p]],
        vertical(a,y+p-a,'#f2dfb6','#d4b778','#cfb886'),'#7c6342');
      if(!i){
        legend(x+10,10,'JOB CONTROL','#794327',6);
        for(let col=0;col<40;col++){
          const u=x+6+col*3.86;
          box(u,14,1.9,17,0,'#88552b24');
          box(u,14+4*((col*7+Math.floor(col/5)+key)%4),1.9,3.3,0,'#382714');
        }
        box(x+6,12,153,.65,0,'#925839');
      }
      box(x+4,y+1,20,p-3,.6,'#824429');
      box(x+27,y+p-3,130,.65,0,'#82522299');
      box(x+159,y,5,p-1,0,active?'#ff8b21':'#ad8251');
      inset.push([x+4,x+29,27-x+4]);
    });
    const lip=H-22;
    box(0,lip,180,21,2,vertical(lip,21,'#b4a897','#645c50','#37322b'),'#17140f');
    box(51,lip+3,78,13,1,'#29241f',alloy,2);
    legend(67,lip+12,'B A T C H   /   7 3','#f1cb85');
    screw(7,lip+9);screw(173,lip+9);
  }else if(id==='terminal-74'){
    shell(0,0,180,H,depth,steel,'#191a19',black,3);
    for(let i=0;i<19;i++)box(9+i*9,3,7,2,.4,'#0e0e0c','#555550');
    rows.forEach(({active,key},i)=>{
      const y=top+i*p,x=active?10:6;
      box(3,y-1,174,p,2,'#0b0c0b','#52534e');
      shell(x,y,168,p-2,active?12:2,'#74736c','#34322e',
        vertical(y,p,'#565653','#323332','#292a29','#191a19'),2);
      box(x+2,y+2,21,p-6,1,active?red:['#586767','#4b5e56','#605954'][(key-1)%3]);
      box(x+26,y+3,128,p-8,1,active?'#ecd8b0':'#bcb8a8','#121211');
      for(let j=0;j<4;j++)box(x+157+j*2.5,y+3,1,p-8,0,'#111211','#555555',.35);
      inset.push([x+2,x+31,180-x-139]);
    });
    for(const a of [6,174])screw(a,H-6);
    legend(68,H-4,'P R O G R A M','#ada897',5);
  }else{
    const dec=id==='dec-vt100';
    shell(0,0,180,H,depth,dec?ivory:alloy,dec?'#8f856f':'#474c4e',dec?ivory:steel,4);
    box(5,top-3,170,p*N+5,2,dec?'#484744':'#242625','#191919');
    if(dec){
      for(let j=0;j<4;j++){
        box(8+j*9,5,8,10,0,'#483532');
        legend(9.5+j*9,13,'LINE'[j],paper,8);
      }
      legend(112,12,'HOST SELECT','#665c50',7);
      box(54,7,51,1,0,'#9b9180');
    }else{
      for(const x of [6,174])screw(x,5);
      legend(65,7,'S E L E C T O R','#333839');
    }
    rows.forEach(({active},i)=>{
      const y=top+i*p,h=p-4;
      box(7,y,166,p-1,1,vertical(y,p,'#10100f','#393a38','#151617'));
      if(dec){
        const a=active?y+2:y-1;
        box(9,y+1,28,p-2,2,'#151616');
        box(10,a+2,26,h,2,active?'#453829':'#797166');
        box(11,a,24,h-1,2,vertical(a,h,...(active?['#a04b22','#ce682d','#ee9355']:['#e1dac6','#bfb5a1','#f6eedb'])),'#302e29');
      }else{
        const b=y+p/2;
        ring(22,b,Math.min(p/2-1,11),alloy);ring(22,b,7,'#191817');
        const swing=Math.min(8,p/2-5),t=active?b-swing:b+swing;
        box(19,Math.min(b,t),6,swing+1,2,horizontal(19,6,'#8a8e8d','#fcf8ec','#6f7473','#292d2f'));
        ring(22,t,3.55,active?'#e98e53':alloy,'#252526');
        box(37,y+2,20,h,1,active?'#8c451e':'#575857');
      }
      const start=dec?41:61;
      box(start,y+2,112-(start-41),h,1,vertical(y,h,'#8d887d','#eee9db','#cecabf'),'#151613');
      ring(163,y+p/2,5,'#12110f','#76736a');
      const lit=active?'#ffd18d':'#463629';
      if(active){c.shadowColor='#ff913a';c.shadowBlur=6*dpr;}
      ring(163,y+p/2,3.3,lit);c.shadowBlur=0;
      ring(162,y+p/2-1,1,'#ffffff70');
      inset.push([dec?13:37,start+4,42]);
    });
    for(const a of [9,171])screw(a,H-5);
  }
  // Fine, deterministic tooth on paper and mouldings, stable across repaints.
  let seed=73;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  c.globalCompositeOperation='source-atop';
  for(let i=0;i<H*24;i++){
    c.fillStyle=i%2?'#ffffff10':'#00000012';c.fillRect(rand()*180,rand()*H,1,.65);
  }
  return inset;
}
