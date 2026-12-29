import {fileURLToPath} from "node:url"
import {createRequire} from 'node:module'
const sharp=createRequire(new URL('../../.build/skyline.cjs',import.meta.url))('sharp')
import {unpack,pack} from './payload.mjs'
import {machine} from '../../apps/terminal/machine.mjs'
const models=['terminal-74','aster-73','ibm-5153','commodore-1702','dec-vt100','adm-3a','mac-128k']
const frames=[
[460,817,514,622],[407,745,473,575],[419,751,586,682],[304,976,529,627],[353,600,443,518],[489,790,449,540],[476,801,670,756]]
function recover(a,w,h,idx,scale){
 let [l,r,t,b]=frames[idx],dx=(r-l)/33,dy=(b-t)/4; if(idx===4||idx===6)l-=17*dx
 const vals=[]
 for(let j=0;j<12;j++)for(let i=0;i<24;i++){
   const x0=l+(idx===4||idx===6?2:1)*dx*(i+2*Math.floor(i/4)),y0=b+dy*((idx===2||idx===3?2:3)-j)
   const cx=(x0-w/2)*scale+w/2,cy=(y0-h/2)*scale+h/2;let sum=0,count=0
   for(let y=Math.round(cy-dy*.31);y<=Math.round(cy+dy*.31);y++)for(let x=Math.round(cx-dx*.34);x<=Math.round(cx+dx*.34);x++){
    sum+=a[y*w+x];count++
   }
   vals.push(sum/count)
 }
 const sorted=vals.slice().sort((a,b)=>a-b),span=sorted[262]-sorted[25]
 if(span<3)return null
 for(const fraction of [.5,.4,.6,.32,.68,.24,.76])for(const sign of [1,-1]){
   const mid=sorted[25]+span*fraction
   const state=unpack(vals.map(v=>Number((v-mid)*sign>0)))
   if(state?.model===models[idx])try{
    if(pack(machine(state))===pack(state))return state
   }catch{}
 }
}
export async function scan(buf){
 const {data,info}=await sharp(buf,{limitInputPixels:8000000}).resize(1280).greyscale().raw().toBuffer({resolveWithObject:true})
 for(const crop of [0,8,16,24,32,40,48]){
 const answers=frames.map((f,i)=>recover(data,info.width,info.height,i,1280/(1280-2*crop))).filter(Boolean)
 if(!answers.length)continue
 return answers.length===1?answers[0]:null
 }
 return null
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 for(const path of process.argv.slice(2))console.log(path,await scan(path))
}
