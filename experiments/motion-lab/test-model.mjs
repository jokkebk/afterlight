import assert from 'node:assert/strict';
import {PROFILES,profile,shares,segments,advanceSample,historyReference,spatialReference,splitFrame,continuousReference,checkFrame} from './model.mjs';
import {reference,metrics} from '../spatial-lab/model.mjs';
let count=0;
function check(name,fn){fn();console.log('PASS',name);count++;}
check('Profile interpolation conserves excitation and broadens monotonically',()=>{
  let previous=0;
  for(let i=0;i<=100;i++){const weights=shares(i/100);assert.ok(Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-12);const variance=weights.reduce((a,b,n)=>a+b*profile(n).sy**2,0);assert.ok(variance>=previous);previous=variance;}
});
check('Source segmentation covers jittered intervals with no gaps or duplicated time',()=>{
  for(const hz of [30,60,75]){let a=0;for(let j=0;j<200;j++){const b=a+1/(j%2?144:50),parts=segments(a,b,hz);assert.ok(Math.abs(parts.reduce((sum,s)=>sum+s.b-s.a,0)-(b-a))<1e-10);for(const s of parts){assert.ok(s.a>=-1e-10&&s.b<=1/hz+1e-10);}a=b;}}
  assert.equal(segments(1e6,1e6+1/60,60).length,1);
  assert.throws(()=>segments(0,1,60));assert.throws(()=>segments(0,.01,0));
});
check('Boundary deposits occur once; integrated pulse conserves energy across cadences',()=>{
  for(const hz of [30,50,60,90,144]){let old=0,total=0,a=0;while(a<1){const b=Math.min(1,a+1/hz),r=advanceSample(old,.7,.1,a,b,1/60,.024);old=r.end;total+=r.area;a=b;}assert.ok(Math.abs(total-.7/60)<1e-12);}
  const first=advanceSample(0,1,.1,0,.1,1/60,.02),second=advanceSample(first.end,1,.1,.1,.2,1/60,.02);assert.equal(first.end,0);assert.ok(second.end>0);
});
const w=12,h=8;
function source(hz=60){return {width:w,height:h,hz,frame(k){const data=new Float32Array(w*h*4);for(let y=2;y<6;y++){const at=(y*w+3+k%5)*4;data[at]=k%3===0?.9:.3;data[at+1]=data[at]*.4;}return {timestamp:k/hz,duration:1/hz,width:w,height:h,data};}};}
check('Changing timestamped frames match independent history under mismatched cadence',()=>{
  for(const sourceHz of [30,60,75])for(const outputHz of [50,144]){
    const src=source(sourceHz),p={tau:.024,broadening:1},states=Array.from({length:PROFILES},()=>new Float64Array(w*h*4));let a=0;
    for(let j=0;j<11;j++){
      const b=a+1/outputHz,areas=states.map(()=>new Float64Array(w*h*4));
      for(const seg of segments(a,b,sourceHz)){
        const f=src.frame(seg.index);
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){const at=(y*w+x)*4,ww=shares(Math.max(...f.data.subarray(at,at+3)));for(let n=0;n<PROFILES;n++)for(let c=0;c<3;c++){const r=advanceSample(states[n][at+c],f.data[at+c]*ww[n],(y+(x+.5)/w)/h/sourceHz,seg.a,seg.b,1/sourceHz,p.tau);states[n][at+c]=r.end;areas[n][at+c]+=r.area;}}
      }
      const expected=historyReference(src,a,b,p);
      for(let n=0;n<PROFILES;n++){for(let at=0;at<areas[n].length;at++)areas[n][at]/=b-a;assert.ok(metrics(expected[n],areas[n]).maxAbsolute<1e-6);}a=b;
    }
  }
});
check('A broad deposited pulse retains its profile while decaying',()=>{
  const src=source(),original=src.frame;src.frame=k=>{const f=original(k);f.data.fill(0);if(k===0)f.data[(3*w+4)*4]=1;return f;};
  for(const a of [.02,.06]){const bands=historyReference(src,a,a+.01,{tau:.024,broadening:1});for(let n=0;n<PROFILES-1;n++)assert.equal(bands[n].reduce((a,b)=>a+b),0);assert.ok(bands[4][(3*w+4)*4]>0);}
});
check('Zero broadening agrees with existing fixed-beam reference',()=>{
  const data=source().frame(0).data,bands=splitFrame(data,0),actual=spatialReference(bands,37,23,w,h),expected=reference(data,37,23,profile(0),'coupled',{sourceWidth:w,sourceHeight:h});assert.equal(metrics(expected,actual).maxAbsolute,0);
});
check('Bank and continuous model coincide at profile knots; off-knot difference is explicit',()=>{
  const data=new Float32Array(w*h*4);data[(4*w+5)*4]=.5;
  assert.ok(metrics(continuousReference(data,37,23,w,h,1),spatialReference(splitFrame(data,1),37,23,w,h)).maxAbsolute<2e-7);
  data[(4*w+5)*4]=.37;const m=metrics(continuousReference(data,37,23,w,h,1),spatialReference(splitFrame(data,1),37,23,w,h));assert.ok(m.maxAbsolute>0&&m.maxAbsolute<.05);
});
check('Spatial profile mixture conserves energy for an interior mark',()=>{
  for(const drive of [.12,.37,.8,1]){const data=new Float32Array(w*h*4);data[(4*w+5)*4]=drive;const out=spatialReference(splitFrame(data,1),48,32,w,h);let energy=0;for(let i=0;i<out.length;i+=4)energy+=out[i]/16;assert.ok(Math.abs(energy-drive)<1e-6);}
});
check('Source packet contract rejects wrong dimensions and timestamps',()=>{
  const f=source().frame(1);checkFrame(f,1,60,w,h);assert.throws(()=>checkFrame({...f,width:10},1,60,w,h));assert.throws(()=>checkFrame({...f,timestamp:0},1,60,w,h));
});
console.log(`${count} checks passed.`);
