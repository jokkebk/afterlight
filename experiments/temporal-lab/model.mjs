import {SW,SH,fixture} from '../spatial-lab/model.mjs';
export {SW,SH};
export const base=fixture('mono');
// Event energy is drive / sourceHz. h(t)=exp(-t/tau)/tau has unit area.
export function phase(x,y,p){return ((y+(x+.5)/SW)/SH)/p.sourceHz;}
export function drive(x,y,k,p){
 const t=k/p.sourceHz;
 if(p.scene==='steady')return .7;
 if(p.scene==='pulse')return k===Math.floor(.5*p.sourceHz)&&x>=64&&x<128&&y>=35&&y<85?.8:0;
 if(p.scene==='bar'){const left=10+Math.floor(k*65/p.sourceHz)%(SW-25);return x>=left&&x<left+7&&y>=20&&y<100?.8:0;}
 const xx=(x+Math.floor(k*28/p.sourceHz))%SW;return base[(y*SW+xx)*4];
}
export function events(x,y,b,p){const out=[],T=1/p.sourceHz,offset=phase(x,y,p);for(let k=0;k*T+offset<b;k++){const t=k*T+offset;out.push({t,E:drive(x,y,k,p)*T});}return out;}
// Direct sum over the finite event history; independent of recurrence/state implementation.
export function direct(x,y,a,b,p){let area=0,end=0;for(const {t,E} of events(x,y,b,p)){const ageB=b-t,ageA=Math.max(0,a-t);area+=E*Math.exp(-ageA/p.tau)*(-Math.expm1(-(ageB-ageA)/p.tau));end+=E/p.tau*Math.exp(-ageB/p.tau);}return {mean:area/(b-a),end};}
export function advance(state,x,y,a,b,p){const dt=b-a,d=Math.exp(-dt/p.tau),lost=-Math.expm1(-dt/p.tau);let end=state*d,area=state*p.tau*lost;const T=1/p.sourceHz,offset=phase(x,y,p),first=Math.max(0,Math.ceil((a-offset)/T));for(let k=first;k*T+offset<b;k++){const t=k*T+offset;if(t<a)continue;const E=drive(x,y,k,p)*T,age=b-t;end+=E/p.tau*Math.exp(-age/p.tau);area+=E*(-Math.expm1(-age/p.tau));}return {state:end,mean:area/dt};}
export function referenceImage(a,b,p,mode=0){const out=new Float32Array(SW*SH*4);for(let y=0;y<SH;y++)for(let x=0;x<SW;x++){const r=direct(x,y,a,b,p),v=mode===1?r.end:mode===2?drive(x,y,Math.floor((b-1e-9)*p.sourceHz),p):r.mean;const i=(y*SW+x)*4;out[i]=out[i+1]=out[i+2]=v;out[i+3]=1;}return out;}
export function schedule(hz,end,jitter=false){const out=[];let a=0,i=0;while(a<end-1e-12){const dt=jitter?(i%2?1/90:1/144):1/hz,b=Math.min(end,a+dt);out.push([a,b]);a=b;i++;}return out;}
export function metrics(a,b){let max=0,sq=0,signal=0;for(let i=0;i<a.length;i+=4){const e=a[i]-b[i];max=Math.max(max,Math.abs(e));sq+=e*e;signal+=a[i]*a[i];}return {maxAbsolute:max,rmse:Math.sqrt(sq/(a.length/4)),relativeL2:signal?Math.sqrt(sq/signal):null};}
export function energySweep(){const records=[];for(const tau of [.002,.016,.060])for(const scene of ['steady','pulse'])for(const hz of [30,50,59.94,60,90,120,144]){const p={tau,scene,sourceHz:60};let state=0,area=0,sampleArea=0;for(const [a,b] of schedule(hz,1)){const r=advance(state,96,60,a,b,p);state=r.state;area+=r.mean*(b-a);sampleArea+=r.state*(b-a);}const expected=direct(96,60,0,1,p).mean;records.push({tau,scene,outputHz:hz,integratedEnergy:area,endpointSampleEnergy:sampleArea,referenceEnergy:expected,relativeEnergyError:expected?Math.abs(area-expected)/expected:0});}return records;}
