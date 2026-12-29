import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {model,stride,travel,height} from '../../lib/crt/cabinets/keyboard-model.mjs';

for(const [id,count] of Object.entries({'terminal-74':61,'aster-73':61,'commodore-1702':65,'ibm-5153':85,'adm-3a':73,'dec-vt100':83,'mac-128k':58})){
  const {camera}=JSON.parse(readFileSync(new URL('../../lib/crt/cabinets/assets/'+id+'/manifest.json',import.meta.url)));
  const m=model(id,camera,true,id==='adm-3a'),{keys,indices,vertices}=m;
  assert.equal(keys.length,count);
  assert.equal(keys.filter(k=>k.name==='Shift').length,2);
  assert.equal(keys.filter(k=>k.name==='1').length,['ibm-5153','dec-vt100','adm-3a'].includes(id)?2:1);
  assert.ok(keys.some(k=>k.name===(id==='mac-128k'?'Command':'Ctrl')));
  if(id==='adm-3a'){
    const main=model(id,camera,true);
    assert.equal(main.keys.length,59);
    assert.equal(keys.filter(k=>k.pad).length,14);
    assert.equal(keys.find(k=>k.name==='Enter').depth,2);
    // Fitting the pad changes the canvas bounds but leaves the desk scale alone.
    const u=(m,k)=>(k.corners[0][0]-.5)*m.frameWidth;
    for(const [i,k] of main.keys.entries())assert.ok(Math.abs(u(main,k)-u(m,keys[i]))<1e-8);
    assert.ok(m.dial[0]>.6&&m.dial[1]<keys[14].corners[0][1]);
    assert.equal(keys.filter(k=>'HJKL'.includes(k.name)).map(k=>k.guide).join(''),'←↓↑→');
    assert.equal(keys.find(k=>k.name==='2').shift,'"');
  }else if(id==='dec-vt100'){
    assert.equal(keys.find(k=>k.name==='Enter').depth,2);
    assert.equal(keys.find(k=>k.name==='1'&&k.pad).shift,undefined);
    assert.equal(keys.filter(k=>k.legend?.startsWith('PF')).length,4);
  }else if(id==='mac-128k'){
    assert.ok(!keys.some(k=>'↑↓←→'.includes(k.name)));
    assert.ok(keys.some(k=>k.name==='Enter')&&keys.some(k=>k.name==='Return'));
  }else{
    assert.ok(model(id,camera).keys.some(k=>k.name==='Clear'));
    assert.ok(m.finish.polish>0);
    if(id==='commodore-1702')
      assert.deepEqual(keys.filter(k=>/^F\d$/.test(k.name)).map(k=>k.shift),['F2','F4','F6','F8']);
    if(id==='ibm-5153'){
      const pad=keys.filter(k=>k.pad);
      assert.equal(pad.length,14);
      assert.ok(pad.find(k=>k.name==='7').z<pad.find(k=>k.name==='1').z);
      assert.ok(pad.every(k=>!k.shift));
    }
  }
  assert.equal(vertices.length%stride,0);
  assert.equal(indices.length%3,0);
  assert.ok(vertices.every(Number.isFinite));
  assert.ok(indices.every(i=>i<vertices.length/stride));
  const parts=new Set();
  for(let i=0;i<vertices.length;i+=stride){
    const part=vertices[i+11];
    parts.add(part);
    assert.ok(part>=0&&part<=count);
    const [u,v]=m.project(vertices[i],vertices[i+1],vertices[i+2]);
    assert.ok(u>0&&u<1&&v>0&&v<1,'entire mesh inside the camera frustum');
  }
  assert.equal(parts.size,count+1);
  const dy=travel/Math.hypot(1,m.slope);
  for(const key of keys){
    const {x,z,h,corners}=key;
    const a=corners[0],b=corners.at(-3),c=corners.at(-2),d=corners.at(-1);
    if(id==='dec-vt100'&&key.name==='Return')assert.equal(corners.length,7);
    assert.ok(c[0]-d[0]>b[0]-a[0],'near edge appears wider');
    const y=.63+m.slope*(m.d-z)+h;
    const [u,v]=m.project(x,y,z);
    assert.ok(u>a[0]&&u<b[0]&&v>a[1]&&v<d[1],key.name+' projects into its button');
    assert.ok(m.project(x,y-dy,z-dy*m.slope)[1]>v+.02*height/m.frameHeight,'press visibly lowers '+key.name);
  }
  console.log('PASS',id,count,'moving keys,',indices.length/3,'triangles');
}
