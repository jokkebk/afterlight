import {renderCard} from './card.mjs'
import {machines,controls} from './signal.mjs'
import {machine} from './machine.mjs'
import {pack} from './skyline.mjs'
const models=Object.keys(machines)
export function testCases(){return models.flatMap(m=>['mix','max','normal','worn','snow'].map(t=>m+'_'+t))}
export async function test(key){
 let [model,type]=key.split('_'),[color,stop,amount]=machines[model]
 if(type==='worn'||type==='snow'){stop=type;amount=100}
 const theme=color==='paper'?{background:'#c4c4c1',foreground:'#101114'}:model==='commodore-1702'?{background:'#292582',foreground:'#adadff'}:{background:'#030805',foreground:'#e7f6e8'}
 const s={model,mode:'1',grid:'auto',color,choice:{amount,stop,motion:true},view:'desk',graphics:true}
 if(type==='mix'||type==='max'){
  const edits=Object.fromEntries(controls.map(({id,max},i)=>[id,type==='max'?max:id==='period'?8.1:(i*17+models.indexOf(model)*7)%57]))
  s.mode='1088x540';s.grid='129x39';s.view='focus';s.graphics=false
  s.choice={amount:83,stop:'custom',motion:false,previous:'raster',custom:{base:'worn',amount:type==='max'?100:87,edits},snowHz:21}
 }
 const state=machine(s),code=pack(state)
 const png=await renderCard(state,theme,null)
 const data=await new Promise(r=>{let reader=new FileReader();reader.onload=()=>r(reader.result);reader.readAsDataURL(png)})
 return {png:data.split(',')[1],info:{code,state}}
}
