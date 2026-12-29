import {scan} from './read.mjs'
import {createRequire} from 'node:module'
import {unpack,pack} from '../../apps/terminal/skyline.mjs'
import {machine,readCard} from '../../apps/terminal/machine.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
const sharp=createRequire(new URL('../../.build/skyline.cjs',import.meta.url))('sharp')
const totals={}
async function check(kind,buf,expected,required=false){
 const result=await scan(buf)
 const t=totals[kind]??={matched:0,rejected:0}
 if(!result)t.rejected++
 else{
  assert(isDeepStrictEqual(machine(result),expected),kind+' incorrect settings')
  t.matched++
 }
 if(required)assert(result,'missing '+kind)
}
const models=['terminal-74','aster-73','ibm-5153','commodore-1702','dec-vt100','adm-3a','mac-128k']
for(const model of models)for(const type of ['normal','worn','snow','mix','max']){
 const key=model+'_'+type,path=key+'.png'
 const expected=readCard(fs.readFileSync(path))
 const code=pack(expected)
 assert.deepEqual(machine(unpack(code)),expected)
 for(let i=0;i<288;i++){
  const damaged=code.slice(0,i)+(1-Number(code[i]))+code.slice(i+1)
  assert.deepEqual(machine(unpack(damaged)),expected)
 }
 await check('PNG',await sharp(path).png().toBuffer(),expected,true)
 for(const width of [960,640,480,320,240,160,120]){
  const buf=await sharp(path).resize(width).jpeg({quality:width<240?50:70}).toBuffer()
  await check('JPEG '+width,buf,expected,width>=240)
 }
 const {width,height}=await sharp(path).metadata()
 for(const n of [2,8,24]){
  await check('Crop '+n,await sharp(path).extract({left:n,top:n,width:width-2*n,height:height-2*n}).png().toBuffer(),expected)
 }
 if(fs.existsSync('bitmap-'+path))await check('Bitmap',fs.readFileSync('bitmap-'+path),expected,true)
}
console.table(totals)
