import {classics,layout} from './classic-keys.mjs';
// Coordinates are in key pitches (approximately 19 mm), +Y up, +Z toward the viewer.
// A case and the keys share one perspective camera with the front of the monitor.
export const finishes={
  ...classics,
  'terminal-74':{shell:0xb8b7ab,cap:0xdfdbca,mod:0x768c83,action:0xd96d32,radius:.25,edge:.86,slope:.26,rail:1.77,legend:0x1d2c28,polish:.23},
  'aster-73':{shell:0xb69b70,cap:0x392e24,mod:0x5e4936,action:0xb74a27,radius:.17,edge:1.12,slope:.285,rail:1.92,legend:0xffebbd,polish:.64},
  'commodore-1702':{shell:0xb69b79,cap:0x453731,mod:0x503f35,action:0xa48365,radius:.69,edge:.92,slope:.25,rail:2.17,legend:0xfff3d9,polish:.56},
  'ibm-5153':{shell:0xd1caba,cap:0xe5dfcf,mod:0xb1aa9c,action:0xaaa597,radius:.135,edge:.71,slope:.31,rail:1.87,legend:0x252327,polish:.13}
};
const main=[
  'Esc 1 2 3 4 5 6 7 8 9 0 + - ⌫:2',
  'Tab:1.5 Q W E R T Y U I O P Å ^ Home:1.5',
  'Caps:1.8 A S D F G H J K L Ö Ä Return:2.2',
  'Shift:2.3 Z X C V B N M , . / ↑ Shift:1.7',
  'Clear:1.7 •:1.3 Space:8 ← ↓ → End'
];
export const shifted='!"#¤%&/()=?_';
export const width=1.34,height=.32,travel=.226;
const rgb=n=>[(n>>16)/255,(n>>8&255)/255,(n&255)/255];
export const stride=14,keySlots=86; // 85 keys and the stationary shell.

// A rounded perimeter, sampled more densely across the dished key faces.
function perimeter(steps,across){
  const ring=[];
  for(let corner=0;corner<4;corner++){
    const sx=corner===0||corner===3?1:-1,sz=corner<2?1:-1;
    for(let i=0;i<=steps;i++){
      const a=(corner+i/steps)*Math.PI/2;
      ring.push([sx,sz,Math.cos(a),Math.sin(a)]);
    }
    if(corner%2===0)for(let i=1;i<across;i++)ring.push([sx*(1-2*i/across),sz,0,sz]);
  }
  return ring;
}
const curved=perimeter(4,6),square=perimeter(4,1),round=perimeter(10,1);
// A swept cable with a parallel-transport frame. The points are laid out in
// the common cabinet projection so the plug meets the jack after a resize.
// Z supplies the lead's real depth and the near/far halves of each coil.
function lead(mac,point,vertices,indices){
  const path=[];
  if(mac){
    // M0110 lead. A narrow strain relief, then a soft elbow down to the
    // desk. The close-wound section sags behind the rear keyboard lip.
    for(const [dy,r] of [[0,.124],[.006,.128],[.009,.12],[.012,.094],[.016,.079]]){
      const p=point(.326,-.041+dy,-2.61+dy*15);
      p.radius=r;path.push(p);
    }
    for(let i=1;i<=26;i++){
      const a=i/26*Math.PI/2;
      path.push(point(.326-.05*(1-Math.cos(a)),-.025+.042*Math.sin(a),-2.37+.53*Math.sin(a)));
    }
    const turns=22,samples=turns*18;
    for(let i=1;i<=samples;i++){
      const t=i/samples,a=2*Math.PI*turns*t,r=.0116*Math.min(1,t*17,(1-t)*17);
      const u=.276-.228*t-.0036*Math.sin(2*Math.PI*t);
      const v=.017+.035*t+.014*Math.sin(t*Math.PI);
      path.push(point(u,v+r*Math.sin(a),-1.84+.82*t+16*r*Math.cos(a)));
    }
    for(let i=1;i<=24;i++){
      const a=i/24*Math.PI/2;
      path.push(point(.048*(1-Math.sin(a)),.052+.017*(1-Math.cos(a)),-1.02+1.25*i/24));
    }
  }else{
    path.push(point(.407,.029,-2.5),point(.44,.03,-2.25));
    for(let i=0;i<=180;i++){
      const t=i/180,a=20*Math.PI*t,r=Math.min(1,t*12,(1-t)*12);
      path.push(point(.461+.073*Math.sin(1.7*t)+.014*r*Math.cos(a),
        .032+.083*t,-2.18+2.7*t+.31*r*Math.sin(a)));
    }
    path.push(point(.525,.115,.64),point(.504,.115,.79),point(.47,.115,.87));
  }
  const norm=a=>{const m=Math.hypot(...a);return a.map(v=>v/m);};
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const base=rgb(mac?0xb7aa94:0x252327),sides=mac?14:10;
  let up=[0,1,0];
  path.forEach((p,i)=>{
    const from=path[Math.max(0,i-1)],to=path[Math.min(i+1,path.length-1)];
    const along=norm(to.map((v,k)=>v-from[k])),right=norm(cross(along,up));
    up=cross(right,along);
    const start=vertices.length/stride;
    const radius=mac?(p.radius??.067):i<2?.16:.13;
    for(let j=0;j<sides;j++){
      const a=2*Math.PI*j/sides,n=right.map((v,k)=>v*Math.cos(a)+up[k]*Math.sin(a));
      vertices.push(...p.map((v,k)=>v+n[k]*radius),...n,...base,0,0,0,mac?7:0,.92);
      if(i){
        const u=start+j,v=start+(j+1)%sides;
        indices.push(u-sides,u,v,u-sides,v,v-sides);
      }
    }
  });
}

export function model(id,camera,terminal=false,padAttached=false){
  const finish=finishes[id],{shell,cap,mod,action,edge,rail,radius,slope}=finish;
  const pc=id==='ibm-5153',home=id==='commodore-1702',wood=id==='aster-73';
  const classic=classics[id],adm=id==='adm-3a',mac=id==='mac-128k',vt=id==='dec-vt100';
  const banks=[main];
  if(pc)banks.unshift(['F1 F2','F3 F4','F5 F6','F7 F8','F9 F10']);
  if(pc)banks.push(['- + /','7 8 9','4 5 6','1 2 3','0:2 .']);
  if(home)banks.push(['F1:1.44','F3:1.44','F5:1.44','F7:1.44']);
  const parse=row=>row.split(' ').map(item=>{
    const [label,size='1']=item.split(':');
    const name=terminal?({Clear:'Ctrl','•':'Alt'}[label]??label):label;
    return {name,size:+size};
  });
  const spans=banks.map(rows=>parse(rows[0]).reduce((n,k)=>n+k.size,0)),gap=pc?.49:.47;
  const w=2*edge+(classic?.span??spans.reduce((a,b)=>a+b)+gap*(banks.length-1));
  const d=rail+(classic?classic.rows+classic.lip:5+.64);
  const deck=z=>.63+slope*(d-z);
  const focal=camera.distance/camera.viewWidth;
  const distance=focal*w/(classic?.coverage??(pc?1.115:1.06));
  const extra=mac?.1:vt?.066:0,frameHeight=height+extra+(mac?.171:vt?.075:0);
  const frameWidth=adm&&padAttached?1.8:width;
  let dial;
  const origin=camera.viewHeight/camera.viewWidth/2-.04-extra;
  const eye=deck(0)+(origin+extra+.044)*distance/focal;
  const project=(x,y,z)=>{
    const scale=focal/(distance-z);
    return [.5+x*scale/frameWidth,((eye-y)*scale-origin)/frameHeight];
  };
  const keys=[],vertices=[],indices=[];
  // Each ring gives the full width/depth, elevation, corner radius, vertical
  // component of the normal and cavity shading. Negative elevations use the desk.
  function loft(x,z,profile,color,{material=0,key=0,dish=0,tilt=0,ring=square,stamp,axis=0}={}){
    const base=rgb(color),n=ring.length;
    const [tw,td]=profile.at(-1);
    let last;
    function vertex(a,b,h,nx,ny,nz,ao){
      const raised=h>=0;
      // Extend the clamshell through the foot of the bezel. The extra flare
      // compensates for perspective where the apron turns up into the hood.
      if(material===5&&raised&&b<0){b-=1.48;a*=1.028;}
      const zz=z+b+axis*h;
      const dip=dish*(a/tw)**2*4;
      const y=raised?deck(z+b)+h+dip-b*tilt:-h;
      const u=.5+a/tw,v=.5+b/td;
      vertices.push(x+a,y,zz,nx-ny*8*dish*a/(tw*tw),ny,nz+(raised?ny*(slope+tilt):0),
        ...base,u,v,key,material,ao);
    }
    for(const [rw,rd,h,r,ny,ao=1] of profile){
      const start=vertices.length/stride,k=Math.sqrt(1-ny*ny);
      for(const [sx,sz,dx,dz] of ring){
        vertex(sx*(rw/2-r)+dx*r,sz*(rd/2-r)+dz*r,h,dx*k,ny,dz*k,ao);
      }
      if(last!==undefined)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        indices.push(last+i,start+i,start+j,last+i,start+j,last+j);
      }
      last=start;
    }
    if(ring===curved){
      // Bridge opposing rim samples so the scoop stays cylindrical through
      // the middle of the cap instead of tapering to a single vertex.
      const half=n/2;
      for(let i=1;i<half;i++){
        const a=last+i-1,b=last+n-i;
        indices.push(a,b,a+1,b,b-1,a+1);
      }
      return;
    }
    if(stamp){
      // Join the deck directly to the inset. A second solid on top would
      // occlude the bottom of the stamp and cast an outward shadow.
      [x,z]=stamp;
      const start=vertices.length/stride;
      for(const [sx,sz,dx,dz] of ring)vertex(sx*.36+dx*.08,sz*.36+dz*.08,.078,0,1,0,1);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        indices.push(last+i,start+i,start+j,last+i,start+j,last+j);
      }
      return;
    }
    const top=profile.at(-1),center=vertices.length/stride;
    vertex(0,0,top[2],0,1,0,top[5]??1);
    for(let i=0;i<n;i++)indices.push(center,last+(i+1)%n,last+i);
  }
  function slab(x,z,rw,rd,lo,hi,r,color,material=0){
    const b=Math.min(.036,r*.45,Math.abs(hi-lo)/2);
    loft(x,z,[[rw,rd,lo,r,0,.68],[rw,rd,hi-b,r,.15],[rw-2*b,rd-2*b,hi,r-b,1]],color,{material});
  }
  if(extra)lead(mac,(u,v,z)=>{
    const k=(distance-z)/focal;
    return [u*k,eye-(v+origin+extra)*k,z];
  },vertices,indices);
  const dark=0x211e19;
  const left=-w/2+edge;
  const stamp=mac?[left+.43,rail+4.5]:null;
  // Split injection-moulded case with a recessed horizontal parting line.
  loft(0,d/2,[
    [w-.58,d-.46,-.07,radius,-.4,.28],[w-.2,d-.18,-.22,radius,0,.64],
    [w-.18,d-.16,-.285,radius,.16,.78],[w-.29,d-.26,-.306,radius,0,.29],
    [w-.28,d-.26,-.36,radius,0,.36],[w-.045,d-.045,-.38,radius,-.24,.86],
    [w,d,-.46,radius,0],
    ...(mac?[[w,d,-.61,radius,.03],[w-.09,d-.1,-.685,radius-.02,.71],
      [w-.45,d-1.11,.078,radius-.056,.88],[w-.52,d-1.22,.078,radius-.07,1]]:
    vt?[[w,d,-.59,radius,.03],[w-.035,d-.12,.005,radius,.32],
      [w-.12,d-.32,.052,radius,.74],[w-.29,d-.68,.078,radius-.075,1]]:
    home?[[w,d,-.63,radius,.1],[w-.024,d-.024,.002,radius,.22],
      [w-.092,d-.092,.098,radius-.032,.52],[w-.24,d-.24,.163,radius-.11,.8],
      [w-.45,d-.45,.2,radius-.21,.95],[w-.82,d-.82,.213,radius-.39,1]]:
    [[w,d,.005,radius,.14],[w-.05,d-.05,.054,radius-.023,.65],
      [w-.17,d-.17,.078,radius-.07,1]])
  ],shell,{ring:round,stamp,material:adm?5:0});
  if(adm)loft(0,d/2,[[w-.5,d-.43,-.07,radius,-.35,.42],[w-.18,d-.16,-.28,radius,0,.8],
    [w-.11,d-.11,-.367,radius,.14]],0x386486,{ring:round});
  function classicCase(){
    function bed(x,z,sx,sz){
      slab(left+x+sx/2,rail+z+sz/2,sx+.076,sz+.076,.079,.102,.069,0x151416);
    }
    if(vt){
      // A one-piece charcoal insert. Only the status panel carries printing.
      slab(0,d/2+.03,w-.82,d-1.44,.077,.102,.34,0x2a292c);
      const cx=left+7;
      slab(cx,rail+.43,9.43,1.13,.101,.577,.046,0x262429,4);
      for(let i=0;i<7;i++){
        const x=cx+(i-3)*1.05;
        slab(x,rail+.177,.16,.16,.577,.61,.08,0x100e0e);
        slab(x,rail+.177,.111,.111,.61,.654,.055,i?0x603028:0xe83220,i?0:3);
      }
    }else if(adm){
      bed(.5,0,15,1);bed(0,1,15,3);bed(2,4,9,1);
      const x=left-1;
      slab(x,rail+2.1,1.25,4,.075,.119,.052,0x627684);
      slab(x,rail+2.1,1.16,3.91,.119,.132,.04,shell,6);
      slab(x,rail+1.47,.18,.18,.132,.17,.09,0xb36a42);
      // The knob stands normal to the sloping deck, above the bracket keys.
      const kx=left+14.24,kz=rail-1.08;
      const knob=(rings,color)=>loft(kx,kz,rings,color,{ring:round,axis:slope});
      knob([[.89,.89,.075,.445,0],[.85,.85,.098,.425,1]],0x262529);
      knob([[.67,.67,.092,.335,0],[.54,.54,.625,.27,.11],[.49,.49,.665,.245,1]],0x161419);
      knob([[.39,.39,.66,.195,.51],[.37,.37,.681,.185,1]],0xe5d6b1);
      knob([[.263,.263,.68,.131,.5],[.252,.252,.69,.126,1]],0x19171a);
      dial=project(kx,deck(kz)+.69,kz+slope*.69);
      if(padAttached){
        const px=left-6.1,pz=rail+2;
        // A flat ribbon runs from the back of the accessory under the shell.
        const first=vertices.length/stride;
        for(let i=0;i<=36;i++){
          const t=i/36,angle=t*Math.PI/2,zz=.85-2.36*Math.sin(angle);
          for(const side of [-1,1]){
            const x=px+4.05*(1-Math.cos(angle))+side*.37*Math.cos(angle);
            vertices.push(x,deck(.82)+.48*Math.sin(Math.PI*t)-.54*t,zz-side*.44*Math.sin(angle),
              -.17,1,.08,...rgb(0x7393a4),0,0,0,0,.81);
          }
          if(i){
            const j=first+2*i;
            indices.push(j-2,j-1,j,j,j-1,j+1);
          }
        }
        loft(px,pz,[[5.67,5.73,-.08,.31,0,.4],[5.98,6.14,-.36,.32,.2]],0x386486,{ring:round});
        loft(px,pz,[[5.97,6.13,-.37,.31,0],[6,6.16,.007,.32,.12],
          [5.93,6.09,.062,.28,.66],[5.84,6,.078,.25,1]],shell,{ring:round});
        bed(-8.1,0,4,4);
      }
    }else{
      bed(0,0,15,4);bed(1,4,13,1);
      // The M0110 has a small blind stamp to the left of Option.
      loft(...stamp,[[.88,.88,.078,.08,1],[.85,.85,.063,.071,.42,.78],
        [.816,.816,.045,.063,.63,.89],[.78,.78,.044,.057,1]],shell,{ring:round,material:4});
    }
  }

  if(classic){
    classicCase();
    for(const k of layout(id,padAttached)){
      const j=Math.floor(k.z-k.depth/2),space=k.name==='Space';
      const h=mac?[.678,.623,.601,.592,.603][j]:vt?[.682,.634,.59,.56,.52,.52][j]:[.78,.72,.68,.64,.65][j];
      const tilt=(mac?.022:adm?.019:.015)*j;
      const color=space?(adm?0x262426:mac?0xb7a180:0x1d1b20):cap;
      capAt(k,left+k.x,rail+k.z,k.depth,h,tilt,color);
    }
  }else buildStandard();

  function buildStandard(){
    const bronze=0xb69f7e,ivory=0xd6cdb9;
    function lamp(x,z,y,color,on=true){
      slab(x,z,.312,.312,y,y+.036,.156,dark);
      loft(x,z,[[.22,.22,y+.035,.11,0],[.213,.213,y+.095,.106,.38],
        [.18,.18,y+.132,.09,.72],[.099,.099,y+.154,.049,.96]],color,{material:on?3:0,ring:round});
    }
    function badge(x,z,y,sx,sz){
      slab(x,z,sx+.1,sz+.1,y,y+.036,.076,dark);
      slab(x,z,sx,sz,y+.036,y+.084,.052,ivory,4);
    }
    function slots(count,x,z,y,pitch,depth){
      for(let i=0;i<count;i++)slab(x+i*pitch,z,pitch*.54,depth,y,y+.024,.036,0x382f28);
    }
    function screw(x,z,y){
      slab(x,z,.19,.19,y,y+.04,.095,dark);
      slab(x,z,.16,.16,y+.04,y+.065,.08,bronze);
      slab(x,z,.12,.026,y+.065,y+.07,.012,dark);
    }
    if(pc){
      // Separate function and number wells. Repeated ridges continue the
      // split at the back edge of the two-piece case.
      loft(0,.803,[[w-.42,1.51,.077,.102,0,.7],[w-.54,1.4,.402,.074,.29],
        [w-.69,1.29,.446,.052,.99]],shell);
      for(let i=0;i<4;i++)slab(0,.338+i*.146,w-7.45,.067,.446,.502,.031,0xcac3b0);
      badge(left+1.09,.591,.446,2.4,.69);
      for(const x of [left+2+gap/2,-left-3-gap/2])
        slab(x,rail+2.49,.18,5.38,.078,.203,.058,shell);
      slab(-left-1.51,.59,3.12,.54,.446,.482,.07,0x5e594d);
      for(let i=0;i<3;i++)lamp(-left-2.37+.86*i,.59,.482,i?0x283225:0x85c545,!i);
    }else if(home){
      // Breadbin moulding with a rounded overhang and a separate F-key island.
      loft(0,1.02,[[w-1.08,1.9,.184,.52,0],[w-1.26,1.73,.351,.465,.52],
        [w-1.53,1.47,.405,.326,.85],[w-1.81,1.19,.425,.24,1]],shell,{ring:round});
      badge(left+2.37,.784,.425,4.38,.74);
      for(const z of [.55,.7,.85,1,1.15,1.3])
        slab(1.48,z,7.98,.087,.425,.475,.043,shell);
      lamp(-left-.76,.777,.425,0xf53720);
    }else if(wood){
      for(const side of [-1,1]){
        loft(side*(w/2-.273),d/2,[[.54,d+.02,-.08,.09,0,.5],[.61,d+.04,.19,.09,.04],
          [.53,d-.052,.308,.055,.82],[.43,d-.154,.34,.04,1]],0x7d4426,{material:2});
        slab(side*(w/2-.645),d/2,.081,d-.22,.078,.165,.04,0xe6cc99);
      }
      slab(0,.71,w-1.54,1.19,.078,.356,.064,0x35291f);
      slab(0,.71,w-1.62,1.1,.356,.413,.045,0x1f211e);
      badge(0,.71,.413,3.79,.766);
      for(const side of [-1,1]){
        for(let i=0;i<26;i++)slab(side*(2.43+i*.152),.71,.083,.67,.413,.468,.035,bronze);
        screw(side*7.42,.71,.413);
      }
      lamp(6.89,.71,.413,0xffac37);
      slab(0,d-.31,w-1.42,.103,.078,.127,.036,0x473224);
    }else{
      slab(0,.713,w-.64,1.31,.078,.423,.125,shell);
      badge(left+2,.552,.423,4.04,.677);
      slots(28,-2.16,.56,.423,.155,.62);
      slab(4.99,.57,3.63,.69,.423,.462,.082,dark);
      for(let i=0;i<3;i++)lamp(4.09+i*.89,.57,.462,[0x97dc63,0x704126,0x5e3028][i],!i);
      for(const side of [-1,1])screw(side*7.62,.58,.423);
      slab(0,d-.29,w-2*edge,.049,.078,.09,.021,0x726f61);
    }

    let cursor=left;
    banks.forEach((rows,bank)=>{
      const span=spans[bank],rowDepth=5/rows.length;
      const top=home?.217:.079;
      loft(cursor+span/2,rail+2.5,[
        [span+.31,5.31,top,.145,1],[span+.23,5.23,top+.036,.105,.8],[span+.02,5.02,top+.005,.063,.52,.52]
      ],dark);
      rows.forEach((row,j)=>{
        let x=cursor;
        for(const {name,size} of parse(row)){
          const cx=x+size/2,cz=rail+rowDepth*(j+.5);
          const h=pc?[.78,.674,.62,.621,.703][j]:home?[.811,.782,.764,.753,.74][j]:
            wood?[.751,.734,.7,.668,.64][j]:[.726,.662,.615,.57,.558][j];
          const tilt=pc?[.091,.044,0,-.045,-.091][j]:home?.028:[.01,.021,.044,.067,.088][j];
          const space=name==='Space',side=home&&bank===1;
          const ink=home?(side?action:cap):pc&&bank===0?mod:name==='Return'||name==='Esc'?action:
            (name.length>1&&!space)||'←↑→↓⌫'.includes(name)?mod:cap;
          const pad=pc&&bank===2;
          const shift=pad?undefined:side?'F'+(2*j+2):shifted['1234567890+-'.indexOf(name)];
          const legend=side?name:pc&&name==='Caps'?'Caps|Lock':undefined;
          capAt({name,shift,size,pad,legend,depth:rowDepth},cx,cz,rowDepth,h,tilt,ink);
          x+=size;
        }
      });
      cursor+=span+gap;
    });
  }
  function capAt(spec,cx,cz,rowDepth,h,tilt,ink){
    const {name,size}=spec,space=name==='Space';
    const key=keys.length+1,tw=size-(mac?.339:adm?.278:pc?.346:home?.245:.311),td=rowDepth-(mac?.29:home?.22:.272);
    // The return key on a VT100 extends up into the gap next to Delete.
    const stepped=vt&&name==='Return';
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      const z=cz+v*rowDepth/2;
      return project(cx+u*size/2,deck(z)+h-tilt*v*rowDepth/2,z);
    });
    if(stepped){
      const onFace=(u,v)=>project(cx+u,deck(cz+v)+h-tilt*v,cz+v);
      corners.splice(1,1,onFace(-.25,-.5),onFace(-.25,-1.5),onFace(.75,-1.5),corners[1]);
      loft(cx+.25,cz-.88,[
        [.93,1.15,.095,.095,.05,.22],[.936,1.17,.25,.1,.12,.52],
        [.77,1.16,h-.032,.125,.31,.89],[.72,1.14,h+.01,.106,.65],
        [.69,1.1,h+.039,.085,.99]
      ],ink,{key,tilt,ring:curved});
    }
    keys.push({...spec,corners,x:cx,z:cz,h});
    // Tapered skirt, rolled shoulder and cylindrical dish on the printing surface.
    // Space has a gently crowned profile so its long front lip stays rounded.
    loft(cx,cz,[
      [size-.066,rowDepth-.058,.095,.093,.03,.24],
      [size-.058,rowDepth-.051,.24,.10,.12,.52],
      [tw+.076,td+.068,h-.068,home?.186:.128,.28,.86],
      [tw+.046,td+.042,h-.024,home?.165:.116,.68],
      [tw,td,h,home?.14:pc?.064:.085,.996]
    ],ink,{key,material:1,dish:space?-.015:adm?.038:mac?.022:vt?.033:pc?.052:wood?.043:home?.036:.027,tilt,ring:curved});
    if(!classic&&(name==='F'||name==='J'))loft(cx,cz+.29,[[.19,.043,h-.29*tilt,.021,.1],[.17,.029,h-.29*tilt+.021,.014,.9]],ink,{key});
  }
  if(keys.length>=keySlots)throw Error('Too many keyboard actuators');
  return {keys,finish,frameWidth,frameHeight,extra,dial,vertices:new Float32Array(vertices),indices:new Uint32Array(indices),
    camera:[focal,distance,eye,origin],slope,w,d,project};
}
