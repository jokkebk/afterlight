import {checkEffects,EFFECT_PRESETS} from '../../lib/crt/index.mjs';
import {SCENES} from './source.mjs';
export const DEFAULT_LOOK=Object.freeze({kind:'aster-picture-look',version:2,wear:.25,scene:'ident',phosphor:'clean',brightness:1,room:.85,time:0,effects:EFFECT_PRESETS.subtle});
export function checkLook(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.kind!=='aster-picture-look'||![1,2].includes(value.version))throw Error('This is not an Aster 73 look.');
 if(value.version===1){if(Object.hasOwn(value,'wear'))throw Error('Version 1 does not contain cabinet wear.');value={...value,version:2,wear:0};}
 if(Object.keys(value).some(k=>!Object.hasOwn(DEFAULT_LOOK,k))||Object.keys(DEFAULT_LOOK).some(k=>!Object.hasOwn(value,k)))throw Error('Look fields are missing or unsupported.');
 if(!SCENES.includes(value.scene)||!['clean','amber','green'].includes(value.phosphor))throw Error('Unsupported picture or phosphor.');
 for(const [key,lo,hi] of [['wear',0,1],['brightness',.25,1.5],['room',.1,1.4],['time',0,86400]])if(!Number.isFinite(value[key])||value[key]<lo||value[key]>hi)throw Error('Invalid '+key+'.');
 if(!value.effects||Object.keys(EFFECT_PRESETS.subtle).some(k=>!Object.hasOwn(value.effects,k)))throw Error('Incomplete effects.');
 return {...value,effects:checkEffects(value.effects)};
}
