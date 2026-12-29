import {renderCard} from './card.mjs'
import {machines,controls} from './signal.mjs'
import {machine} from './machine.mjs'
import {pack} from './payload.mjs'
const models=Object.keys(machines)
function art(bits,model){
 const sky=Array.from({length:18},()=>Array(36).fill(' '))
 function draw(x,y,s){for(let c of s)sky[y][x++]=c}
 draw(2,1,'+');draw(13,0,'.');draw(21,1,'*');draw(32,2,'+');draw(1,3,'.')
 draw(14,3,'(_)');draw(15,2,'_')
 for(let [i,h] of [12,14,12,13,15,12].entries()){
  let x=i*6,y=17-h
  draw(x,y,' ____ ')
  if(i===1||i===4){draw(x+2,y-1,'/|');draw(x+3,y-2,'+')}
  for(let k=0;k<h;k++){
   let row='|'
   for(let j=0;j<4;j++)row+=k>=12?':':bits[k*24+i*4+j]==='1'?'#':' '
   draw(x,17-k,row+'|')
  }
 }
 return ['A F T E R L I G H T',...sky.map(r=>r.join('')),'====================================',model.toUpperCase()+'   /   NIGHT SHIFT','READY.']
}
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
 const state=machine(s),code=pack(state),lines=art(code,model)
 for(let i=0;i<lines.length;i++) if(model==='mac-128k'||model==='dec-vt100') lines[i]=Array.from(lines[i],c=>c+('_='.includes(c)?c:' ')).join('')
 const png=await renderCard(state,theme,null,lines)
 const data=await new Promise(r=>{let reader=new FileReader();reader.onload=()=>r(reader.result);reader.readAsDataURL(png)})
 return {png:data.split(',')[1],info:{code,lines,state}}
}
