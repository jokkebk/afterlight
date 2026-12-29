// Surface study v0.3: ray-intersected geometry; optical/material parameters remain uncalibrated.
export const OPTICS_DEFAULTS={curvature:.55,glass:.45,scatter:.25,bounce:.55,room:.65,frame:true,shape:'sphere'};
// Legacy spill values map to both new light controls; new exports use explicit fields.
export const resolveOptics=p=>({...p,scatter:p.scatter??p.spill??.25,bounce:p.bounce??p.spill??.55,room:p.room??1});
export function checkOptics(p){p=resolveOptics(p);for(const key of ['curvature','glass','scatter','bounce','room'])if(!Number.isFinite(p[key])||p[key]<0||p[key]>1)throw Error('Optics parameters must be in [0, 1].');if(p.shape!==undefined&&!['sphere','cylinder'].includes(p.shape))throw Error('Unknown surface shape.');if(typeof p.frame!=='boolean')throw Error('Frame must be boolean.');}
export const bare=p=>!p.frame&&p.curvature===0&&p.glass===0&&resolveOptics(p).scatter===0;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a*(1-t)+b*t;
export const CAMERA=5.5,ASPECT=4/3;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const normalize=a=>{const n=Math.hypot(...a);return a.map(v=>v/n);};
// Perspective ray intersection with a sphere or a vertical cylinder, tangent at z=0.
export function intersectSurface(u,v,p){
 const x=(2*u-1)*ASPECT/(p.frame?.89:1),y=(2*v-1)/(p.frame?.84:1),D=CAMERA;
 if(p.curvature===0)return {point:[x,y,0],normal:[0,0,1],uv:[x/ASPECT,y]};
 const R=2.8/p.curvature,cylinder=p.shape==='cylinder',a=x*x+(cylinder?0:y*y)+D*D,b=-2*D*(D+R),c=D*D+2*D*R,disc=b*b-4*a*c;
 if(disc<0)return null;
 const t=2*c/(-b+Math.sqrt(disc)),point=[t*x,t*y,D*(1-t)],normal=normalize([point[0],cylinder?0:point[1],point[2]+R]);
 return {point,normal,uv:[point[0]/ASPECT,point[1]]};
}
export function surface(u,v,p){return intersectSurface(u,v,p)?.uv??[10,10];}
export function reflectedDirection(hit){const V=normalize([-hit.point[0],-hit.point[1],CAMERA-hit.point[2]]),d=dot(V,hit.normal);return hit.normal.map((n,i)=>2*d*n-V[i]);}
export function roundedDistance(x,y,hx=1,hy=1,r=.09){const a=Math.abs(x)-hx+r,b=Math.abs(y)-hy+r;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-r;}
export function sampleLinear(src,w,h,u,v){const x=clamp(u*w-.5,0,w-1),y=clamp(v*h-.5,0,h-1),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,w-1),y1=Math.min(y0+1,h-1);return [0,1,2].map(c=>mix(mix(src[(y0*w+x0)*4+c],src[(y0*w+x1)*4+c],x-x0),mix(src[(y1*w+x0)*4+c],src[(y1*w+x1)*4+c],x-x0),y-y0));}
export const KERNEL=[1,8,28,56,70,56,28,8,1].map(v=>v/256);
export function blurReference(src,w,h){const bw=Math.ceil(w/4),bh=Math.ceil(h/4),small=new Float32Array(bw*bh*4),horizontal=new Float32Array(small.length),out=new Float32Array(small.length);
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)for(let c=0;c<3;c++)for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++)small[(y*bw+x)*4+c]+=src[(Math.min(y*4+yy,h-1)*w+Math.min(x*4+xx,w-1))*4+c]/16;
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)for(let c=0;c<3;c++)for(let k=-4;k<=4;k++)horizontal[(y*bw+x)*4+c]+=small[(y*bw+clamp(x+k*2,0,bw-1))*4+c]*KERNEL[k+4];
 for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)for(let c=0;c<3;c++)for(let k=-4;k<=4;k++)out[(y*bw+x)*4+c]+=horizontal[(clamp(y+k*2,0,bh-1)*bw+x)*4+c]*KERNEL[k+4];
 return {data:out,width:bw,height:bh};
}
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
// Lights are rectangles in a plane in front of the tube, sampled along the reflected ray.
export function roomReflection(hit){const r=reflectedDirection(hit);if(r[2]<=0)return 0;const t=(3-hit.point[2])/r[2],x=hit.point[0]+t*r[0],y=hit.point[1]+t*r[1];
 const panel=(cx,cy,hx,hy,soft)=>(1-smooth(hx-soft,hx+soft,Math.abs(x-cx)))*(1-smooth(hy-soft,hy+soft,Math.abs(y-cy)));
 return .7*panel(-2.2,-2.3,1.35,.35,.16)+.18*panel(3,-.4,.3,1.5,.22);
}
// Coarse area-emitter quadrature. The receiver is an illustrative inward-facing
// recess, not a measured cabinet mesh. Front-face contribution below approximates
// secondary transport and is deliberately much weaker than direct recess light.
export function housingIrradiance(blur,u,v,p){
 if(!p.frame)return [0,0,0];
 const px=2*u-1,py=2*v-1,hit=intersectSurface(u,v,p);
 if(roundedDistance(px,py,.994,.992,.035)>0||hit&&roundedDistance(...hit.uv,1,1,.13)<-.035)return [0,0,0];
 const weight=smooth(-.12,.12,Math.abs(px)/.915-Math.abs(py)/.865),N=normalize([-Math.sign(px)*weight,-Math.sign(py)*(1-weight),.12]);
 const receiver=[px/.89*ASPECT*(CAMERA-.08)/CAMERA,py/.84*(CAMERA-.08)/CAMERA,.08],sum=[0,0,0];
 for(let y=0;y<8;y++)for(let x=0;x<12;x++){
  const u=(x+.5)/12,v=(y+.5)/8,sx=(2*u-1)*ASPECT,sy=2*v-1,R=p.curvature?2.8/p.curvature:1;
  const z=p.curvature?Math.sqrt(R*R-sx*sx-(p.shape==='cylinder'?0:sy*sy))-R:0;
  const normal=p.curvature?normalize([sx,p.shape==='cylinder'?0:sy,z+R]):[0,0,1],delta=[receiver[0]-sx,receiver[1]-sy,receiver[2]-z],dist2=dot(delta,delta),dir=normalize(delta);
  const area=4*ASPECT/96/Math.max(normal[2],.1),factor=Math.max(dot(normal,dir),0)*Math.max(-dot(N,dir),0)*area/(Math.PI*(dist2+.025));
  const emission=sampleLinear(blur.data,blur.width,blur.height,u,v);for(let c=0;c<3;c++)sum[c]+=emission[c]*factor;
 }
 return sum;
}
export function housingReference(blur,w,h,p){const width=Math.ceil(w/4),height=Math.ceil(h/4),data=new Float32Array(width*height*4);
 if(p.frame&&p.bounce>0)for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(housingIrradiance(blur,(x+.5)/width,(y+.5)/height,p),(y*width+x)*4);
 return {data,width,height};
}
export function shadeReference(src,w,h,blur,u,v,p,exposure=1,housing=null){
 const px=2*u-1,py=2*v-1,outer=roundedDistance(px,py,.994,.992,.035),opening=roundedDistance(px,py,.915,.865,.085);
 if(p.frame&&outer>0)return [.003,.004,.005].map(c=>c*p.room);
 const hit=intersectSurface(u,v,p),q=hit?.uv??[10,10],d=roundedDistance(q[0],q[1],1,1,.13),uv=q.map(x=>(x+1)/2),soft=sampleLinear(blur.data,blur.width,blur.height,...uv).map(c=>c*exposure);
 const irradiance=housing?sampleLinear(housing.data,housing.width,housing.height,u,v):housingIrradiance(blur,u,v,p);
 if(p.frame&&opening>=0){
  // Broad flat plastic front, narrow chamfers, and a fine deterministic molded texture.
  const grain=.0007*Math.sin(px*1371)*Math.sin(py*1193),edge=1-smooth(0,.018,-outer),lip=1-smooth(0,.018,opening);
  const level=.038*(.94-.12*py)+grain+edge*.009*(-py-.25*px)-lip*.014;
  const transfer=.025*Math.exp(-opening/.06)+.09*Math.exp(-opening/.012);
  return [1.02,1,.95].map((t,i)=>level*t*p.room+irradiance[i]*p.bounce*exposure*transfer);
 }
 if(!hit||d>0){if(!p.frame)return [0,0,0];const depth=clamp(-opening/.065),light=.008*(.85+.4*py+.2*px)*(1-.55*depth);
  return irradiance.map((c,i)=>light*[1.02,1,.95][i]*p.room+c*p.bounce*exposure*.28);
 }
 const light=sampleLinear(src,w,h,...uv).map(c=>c*exposure),V=normalize([-hit.point[0],-hit.point[1],CAMERA-hit.point[2]]),cos=clamp(dot(V,hit.normal)),fresnel=.04+.96*(1-cos)**5;
 // Occlusion of room illumination by a front lip; emitted light is not multiplied by this shadow.
 let visibility=1;if(p.frame){const L=[-3,-4,5],t=(.14-hit.point[2])/(L[2]-hit.point[2]),sx=hit.point[0]+t*(L[0]-hit.point[0]),sy=hit.point[1]+t*(L[1]-hit.point[1]);
  const projectedX=sx*CAMERA/(CAMERA-.14)/ASPECT*.89,projectedY=sy*CAMERA/(CAMERA-.14)*.84;
  visibility=1-smooth(-.025,.035,roundedDistance(projectedX,projectedY,.915,.865,.085));
 }
 let specVisibility=1;if(p.frame){const r=reflectedDirection(hit);if(r[2]<=0)specVisibility=0;else{const t=(.14-hit.point[2])/r[2],x=(hit.point[0]+t*r[0])*CAMERA/(CAMERA-.14)/ASPECT*.89,y=(hit.point[1]+t*r[1])*CAMERA/(CAMERA-.14)*.84;specVisibility=1-smooth(-.012,.012,roundedDistance(x,y,.915,.865,.085));}}
 const contact=p.frame?smooth(0,.018,-d):1,reflection=p.room*p.glass*fresnel*(.28*(.65+.35*visibility)+.8*roomReflection(hit)*specVisibility)*contact,transmission=1-p.glass*.055;
 return light.map((c,i)=>mix(c,soft[i],p.scatter*.1)*transmission*mix(1,[.975,.99,1][i],p.glass)+reflection*[.9,.96,1][i]);
}
export function opticsReference(src,w,h,p,exposure=1){checkOptics(p);p=resolveOptics(p);if(!Number.isFinite(exposure)||exposure<0)throw Error('Invalid exposure.');const out=new Float32Array(src.length);if(bare(p)){for(let i=0;i<src.length;i++)out[i]=i%4===3?1:src[i]*exposure;return out;}const blur=blurReference(src,w,h),housing=housingReference(blur,w,h,p);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;for(let yy=0;yy<4;yy++)for(let xx=0;xx<4;xx++){const c=shadeReference(src,w,h,blur,(x+(xx+.5)/4)/w,(y+(yy+.5)/4)/h,p,exposure,housing);for(let k=0;k<3;k++)out[i+k]+=c[k]/16;}out[i+3]=1;}return out;
}
