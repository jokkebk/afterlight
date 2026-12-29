import {checkSignal} from '../signal-lab/model.mjs';
export const PROFILE_VERSION=1;
export const FRONTS=['commodore-1702','ibm-5153','aster-73','terminal-74','adm-3a','dec-vt100','mac-128k','studio','bare'];
export const SCENES=['landscape','chart','grid','light','orbit','arcade','scroll','beam','black','signal','type'];
// Optional additions to v1. Omitted controls reproduce the original clean path.
export const ranges={
 bloom:['Phosphor glow',.65,.01,.18],convergence:['RGB separation',1,.01,.3],
 falloff:['Edge shading',1,.01,.35],wear:['Cabinet wear',1,.01,.36],
 texture:['Tube texture',1,.01,.12],grain:['Signal grain',.16,.001,0],
 band:['Rolling light',.65,.005,0],weave:['Horizontal weave',5,.05,0]
};
const defaults={mode:'rgb',display:'rgb',spread:.65,dither:.4,drive:.85,exposure:1,transfer:'srgb',gamma:2.4,phase:0,room:.65,bounce:1,glass:.3,power:true,lightingOnly:false,...Object.fromEntries(Object.keys(ranges).map(k=>[k,0]))};
function object(v,label,keys){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid '+label);for(const k of Object.keys(v))if(!keys.includes(k))throw Error('Unknown '+label+' field: '+k);}
function choice(v,values,label){if(!values.includes(v))throw Error('Invalid '+label);return v;}
function number(v,min,max,label){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Invalid '+label);return v;}
export function validateProfile(raw){
 object(raw,'profile',['kind','version','name','cabinet','settings','signal','optics','binding','input']);if(raw.kind!=='afterlight-profile'||raw.version!==PROFILE_VERSION)throw Error('Unsupported profile kind or version.');if(typeof raw.name!=='string'||raw.name.length<1||raw.name.length>100)throw Error('Profile needs a short name.');const cabinet=choice(raw.cabinet,FRONTS,'cabinet');
 object(raw.settings,'settings',Object.keys(defaults));const s={...defaults,...raw.settings};choice(s.mode,['rgb','amiga','c64','ega','rgbi','mono'],'palette');choice(s.display,['rgb','soft','clean','green','amber'],'display');choice(s.transfer,['srgb','power'],'transfer');
 for(const [k,a,b] of [['spread',0,1],['dither',0,1],['drive',.05,1],['exposure',.5,1.5],['gamma',2.2,2.8],['phase',0,0],['room',0,1.5],['bounce',0,3],['glass',0,1]])number(s[k],a,b,k);
 for(const [key,[,max]] of Object.entries(ranges))number(s[key],0,max,key);
 for(const k of ['power','lightingOnly'])if(typeof s[k]!=='boolean')throw Error('Invalid '+k);
 object(raw.signal,'signal',['path','bandwidth','crosstalk','delay','phase','saturation']);const signal=checkSignal(raw.signal);
 object(raw.optics,'optics',['shape','curvature','scatter','frame']);const o=raw.optics;choice(o.shape,['sphere','cylinder'],'shape');number(o.curvature,0,1,'curvature');number(o.scatter,0,1,'scatter');if(typeof o.frame!=='boolean')throw Error('Invalid frame');
 if(['studio','bare'].includes(cabinet)&&(s.room>1||s.bounce>1||!s.power||s.lightingOnly))throw Error('Adjustable and bare views require supported light ranges and power on.');
 const binding=choice(raw.binding,['room','bounce','mode'],'binding');object(raw.input,'input',['kind','scene','seconds','sha256','name']);const input=raw.input;choice(input.kind,['authored','current','local-image'],'input');
 let cleanInput={kind:input.kind};if(input.kind==='authored'){cleanInput.scene=choice(input.scene,SCENES,'scene');cleanInput.seconds=number(input.seconds??0,0,24,'scene time');}else if(input.kind==='local-image'){if(typeof input.sha256!=='string'||!/^[a-f0-9]{64}$/.test(input.sha256))throw Error('Invalid image fingerprint');cleanInput.sha256=input.sha256;if(input.name!==undefined){if(typeof input.name!=='string'||input.name.length>255)throw Error('Invalid image name');cleanInput.name=input.name;}}
 return {kind:'afterlight-profile',version:PROFILE_VERSION,name:raw.name,cabinet,settings:s,signal,optics:{shape:o.shape,curvature:o.curvature,scatter:o.scatter,frame:o.frame},binding,input:cleanInput};
}
