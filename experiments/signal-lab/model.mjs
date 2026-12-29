// Active-picture PAL study: re-encode display RGB, not a VIC-II voltage model.
export const DEFAULT_SIGNAL=Object.freeze({path:'rgb',bandwidth:1.1,crosstalk:.65,delay:1,phase:0,saturation:1});
export const PAL=Object.freeze({oversample:4,carrierPerPixel:9/16,pixelClockMHz:7.881989,model:'pal-active-1'});
export function checkSignal(p){const q={...DEFAULT_SIGNAL,...p};if(!['rgb','yc','pal'].includes(q.path))throw Error('Unknown signal path.');for(const [k,lo,hi] of [['bandwidth',.6,1.8],['crosstalk',0,1],['delay',0,1],['phase',0,1],['saturation',0,1.5]])if(!Number.isFinite(q[k])||q[k]<lo||q[k]>hi)throw Error('Invalid signal '+k);return q;}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Normalized, symmetric windowed-sinc FIR. Frequencies use samples, not pixels.
export function lowpass(cutoff,radius=24){const k=new Float64Array(2*radius+1);let sum=0;for(let i=-radius;i<=radius;i++){const x=i/radius,window=.42+.5*Math.cos(Math.PI*x)+.08*Math.cos(2*Math.PI*x);const v=(i===0?2*cutoff:Math.sin(2*Math.PI*cutoff*i)/(Math.PI*i))*window;k[i+radius]=v;sum+=v;}return k.map(v=>v/sum);}
function filter(a,k){const out=new Float64Array(a.length),r=(k.length-1)/2;for(let i=r;i<a.length-r;i++){let v=0;for(let j=0;j<k.length;j++)v+=a[i+j-r]*k[j];out[i]=v;}return out;}
export function signalImage(bytes,w,h,params=DEFAULT_SIGNAL){
 const p=checkSignal(params);if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048||bytes.length!==w*h*4)throw Error('Invalid signal image.');if(p.path==='rgb')return new Uint8ClampedArray(bytes);
 const S=PAL.oversample,pad=112,n=w*S+pad*2,omega=2*Math.PI*PAL.carrierPerPixel/S,k=lowpass(p.bandwidth/(PAL.pixelClockMHz*S)),ky=lowpass(.115,12),out=new Uint8ClampedArray(bytes.length);let previousU,previousV;
 for(let y=0;y<h;y++){
  const Y=new Float64Array(n),U=new Float64Array(n),V=new Float64Array(n),cs=new Float64Array(n),sn=new Float64Array(n),sign=y%2?-1:1;
  for(let i=0;i<n;i++){const x=clamp(Math.floor((i-pad)/S),0,w-1),j=(y*w+x)*4,r=bytes[j]/255,g=bytes[j+1]/255,b=bytes[j+2]/255;Y[i]=.299*r+.587*g+.114*b;U[i]=.492*(b-Y[i])*p.saturation;V[i]=.877*(r-Y[i])*p.saturation;const a=omega*(i-pad+.5)+y*Math.PI+p.phase*2*Math.PI;cs[i]=Math.cos(a);sn[i]=Math.sin(a)*sign;}
  const uf=filter(U,k),vf=filter(V,k),yf=filter(Y,ky),carrier=new Float64Array(n),encoded=new Float64Array(n),mu=new Float64Array(n),mv=new Float64Array(n),cu=new Float64Array(n),cv=new Float64Array(n);
  for(let i=0;i<n;i++){carrier[i]=uf[i]*cs[i]+vf[i]*sn[i];encoded[i]=yf[i]+carrier[i];mu[i]=2*encoded[i]*cs[i];mv[i]=2*encoded[i]*sn[i];cu[i]=2*carrier[i]*cs[i];cv[i]=2*carrier[i]*sn[i];}
  const du=filter(mu,k),dv=filter(mv,k),su=filter(cu,k),sv=filter(cv,k),residual=new Float64Array(n);
  for(let i=0;i<n;i++)residual[i]=encoded[i]-du[i]*cs[i]-dv[i]*sn[i];
  const dy=filter(residual,ky),mix=p.path==='pal'?p.crosstalk:0,currentU=new Float64Array(w),currentV=new Float64Array(w),currentY=new Float64Array(w);
  for(let x=0;x<w;x++)for(let j=0;j<S;j++){const i=pad+x*S+j;currentY[x]+=(yf[i]*(1-mix)+dy[i]*mix)/S;currentU[x]+=(su[i]*(1-mix)+du[i]*mix)/S;currentV[x]+=(sv[i]*(1-mix)+dv[i]*mix)/S;}
  for(let x=0;x<w;x++){const Y=currentY[x],u=currentU[x]*(1-p.delay*.5)+(previousU?.[x]??currentU[x])*p.delay*.5,v=currentV[x]*(1-p.delay*.5)+(previousV?.[x]??currentV[x])*p.delay*.5;const rgb=[Y+v/.877,Y-(.114/.587)*u/.492-(.299/.587)*v/.877,Y+u/.492],i=(y*w+x)*4;for(let c=0;c<3;c++)out[i+c]=Math.round(clamp(rgb[c],0,1)*255);out[i+3]=255;}
  previousU=currentU;previousV=currentV;
 }
 return out;
}
