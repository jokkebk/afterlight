import assert from 'node:assert/strict';
import {cdf,cellIntegral,xWeight,maskIntervals,fixture,reference,metrics,SW,SH} from './model.mjs';
let count=0;function check(name,fn){fn();console.log('PASS',name);count++;}
check('CDF symmetry and Gaussian mass',()=>{assert.ok(Math.abs(cdf(0)-.5)<1e-8);assert.ok(Math.abs(cdf(1)+cdf(-1)-1)<1e-12);assert.ok(Math.abs(cdf(1)-.841344746)<1e-7);});
check('Cell energy is conserved over a large integration interval',()=>{for(const sx of [.15,.3,.6])assert.ok(Math.abs(cellIntegral(-20,20,0,sx)-1)<1e-12);});
check('Pixel integration agrees with independent midpoint quadrature',()=>{
 for(const sx of [.15,.3,.6])for(const [a,b] of [[-.2,.7],[.3,1.8],[-2,2]]){
  const n=20000,dx=(b-a)/n;let sum=0;for(let k=0;k<n;k++){const x=a+(k+.5)*dx;sum+=(cdf(x/sx)-cdf((x-1)/sx))*dx;}
  assert.ok(Math.abs(sum-cellIntegral(a,b,0,sx))<5e-7);
 }
});
check('Masked integration agrees with quadrature inside stripe intervals',()=>{
 const p={sx:.3,pitch:.45,phase:.13,fill:.8,mask:true};
 for(let c=0;c<3;c++)for(const [a,b] of [[0,1],[.31,.56],[-.4,.8]]){
  let sum=0;for(const [lo,hi] of maskIntervals(a,b,p.pitch,p.phase,p.fill,c)){const n=4000,dx=(hi-lo)/n;for(let k=0;k<n;k++){const x=lo+(k+.5)*dx;sum+=(cdf(x/p.sx)-cdf((x-1)/p.sx))*dx;}}
  assert.ok(Math.abs(sum/(b-a)-xWeight(a,b,0,p,c))<2e-6);
 }
});
check('Mask coverage equals fill fraction over full periods',()=>{for(let c=0;c<3;c++){const q=maskIntervals(-.47,3.13,.9,.13,.8,c).reduce((s,[a,b])=>s+b-a,0)/3.6;assert.ok(Math.abs(q-.8/3)<1e-12);}});
check('Black input stays black',()=>{const p={sx:.3,sy:.25,pitch:.9,phase:.13,fill:.8,shift:0,mask:true},r=reference(new Float32Array(SW*SH*4),48,30,p);for(let i=0;i<r.length;i++)if(i%4!==3)assert.equal(r[i],0);});
check('All methods agree with mask disabled',()=>{const p={sx:.3,pitch:.9,phase:.13,fill:.8,mask:false};for(let c=0;c<3;c++)assert.equal(xWeight(.2,.7,0,p,c,'coupled'),xWeight(.2,.7,0,p,c,'point'));});
check('Known approximation loses signal/mask correlation',()=>{const p={sx:.15,pitch:1.8,phase:.13,fill:.8,mask:true};assert.ok(Math.abs(xWeight(0,1,0,p,0,'coupled')-xWeight(0,1,0,p,0,'decoupled'))>.001);});
check('Metric normalization ignores alpha and reports known error',()=>{const m=metrics(new Float32Array([0,0,0,1]),new Float32Array([1,1,1,0]));assert.equal(m.rmse,1);assert.equal(m.mae,1);});
check('Fixtures are finite and bounded',()=>{for(const k of ['reader','mono','patterns','white','impulse'])for(const v of fixture(k))assert.ok(Number.isFinite(v)&&v>=0&&v<=1);});
check('Monochrome fixture has equal channel excitation',()=>{const s=fixture('mono');for(let i=0;i<s.length;i+=4){assert.equal(s[i],s[i+1]);assert.equal(s[i],s[i+2]);}});
console.log(`${count} checks passed.`);
