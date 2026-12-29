import assert from 'node:assert/strict';import {validateProfile} from './profile.mjs';
const p={kind:'afterlight-profile',version:1,name:'Test',cabinet:'commodore-1702',settings:{mode:'c64'},signal:{path:'pal'},optics:{shape:'sphere',curvature:.55,scatter:.25,frame:true},binding:'room',input:{kind:'authored',scene:'landscape',seconds:0}};
const good=validateProfile(p);assert.deepEqual(validateProfile(JSON.parse(JSON.stringify(good))),good);assert.equal(good.settings.exposure,1);
for(const change of [q=>q.version=2,q=>q.cabinet='https://example.com/mesh',q=>q.settings.drive=Infinity,q=>q.signal.path='ntsc',q=>q.optics.frame=1,q=>q.input.scene='javascript:alert(1)',q=>q.input.seconds=-1,q=>q.settings.power='false',q=>q.extra='unknown']){const q=structuredClone(p);change(q);assert.throws(()=>validateProfile(q));}
assert.throws(()=>validateProfile(JSON.parse(JSON.stringify(p).replace('"settings":{','"settings":{"__proto__":{},'))));
const q=structuredClone(good);q.cabinet='studio';q.settings.bounce=2;assert.throws(()=>validateProfile(q));
assert.throws(()=>validateProfile({...p,input:{kind:'local-image',sha256:'bad'}}));assert.equal(validateProfile({...p,input:{kind:'current'}}).input.kind,'current');
assert.equal(good.settings.bloom,0);
for(const cabinet of ['adm-3a','dec-vt100','mac-128k','terminal-74','aster-73']){
 const view={...p,cabinet,input:{kind:'authored',scene:'type'},settings:{wear:.3,bloom:.45,convergence:.8,texture:.5,grain:.014}};
 const profile=validateProfile(view);
 assert.deepEqual(validateProfile(profile),profile);
 for(const key of ['bloom','wear','convergence','texture','grain','weave','band','falloff']){
  for(const value of [-.01,6,NaN,'0'])assert.throws(()=>validateProfile({...view,settings:{[key]:value}}));
 }
}
console.log('PASS profile round trip, defaults, bounds, enums, unknown fields, prototype key, unsupported version, cross-field constraints and local-image contract');
