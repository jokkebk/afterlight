const models=['terminal-74','aster-73','ibm-5153','commodore-1702','dec-vt100','adm-3a','mac-128k']
const ids=['clean','raster','grille','bloom','echo','trail','drift','snow','roll','worn','custom']
const modes=['1','1.25','1.5','2','wide','ega','vga'],grids=['auto','native','80','96','120','132','fit']
const views=['desk','tube','focus','flat'],colors=['clean','green','amber','white','paper']
const fields='grille convergence scan texture falloff wear bloom soft glass echo trail grain snowHz sweep period pull magnet'.split(' ')
const two=(s,list)=>list.includes(s)?[0,list.indexOf(s)]:s.split('x').map(Number)
function crc(bits){
 let x=0xffff
 for(let b of bits)x=((x<<1)^(((x>>15)^Number(b))?0x1021:0))&65535
 return x
}
const mask=n=>Number(((n*719+53)%137)<68)
export function pack(s){
 let bits=''
 function put(x,n){
   if(!Number.isInteger(x)||x<0||x>=2**n)throw Error('Value outside schema')
   bits+=x.toString(2).padStart(n,'0')
 }
 const c=s.choice,u=c.custom
 put(0x596,11);put(models.indexOf(s.model),3)
 const [w,h]=two(s.mode,modes),[cols,rows]=two(s.grid,grids)
 put(w,12);put(h,11);put(cols,9);put(rows,7)
 put(colors.indexOf(s.color),3);put(ids.indexOf(c.stop),4);put(c.amount,7);put(+c.motion,1)
 put(views.indexOf(s.view),2);put(+s.graphics,1);put(c.snowHz??63,6)
 put(u?ids.indexOf(u.base):0,4);put(u?ids.indexOf(c.previous):0,4);put(u?.amount??0,7)
 for(let field of fields){
  const n=field==='period'?8:7
  const x=u?.edits[field]
  put(x==null?2**n-1:Math.round(x*(n===8?10:1)),n)
 }
 put(crc(bits),16)
 if(bits.length!==228)throw Error('Bad length')
 const out=[]
 for(let k=0;k<12;k++){
  const block=[],data=bits.slice(19*k,19*k+19).split('').map(Number)
  let p=0
  for(let i=1;i<=24;i++)if(i&(i-1)){block[i]=data.shift();if(block[i])p^=i}
  for(let i of [1,2,4,8,16])block[i]=Number(!!(p&i))
  for(let i=1;i<=24;i++){
   const j=(i-1)*12+k
   out[j]=block[i]^mask(j)
  }
 }
 return out.join('')
}
export function unpack(raw){
 let bits=''
 for(let k=0;k<12;k++){
  const block=[]
  let p=0
  for(let i=1;i<=24;i++){
   const j=(i-1)*12+k
   block[i]=raw[j]^mask(j)
   if(block[i])p^=i
  }
  if(p>24)return null
  if(p)block[p]^=1
  for(let i=1;i<=24;i++)if(i&(i-1))bits+=block[i]
 }
 if(crc(bits.slice(0,212))!==parseInt(bits.slice(212),2))return null
 let i=0
 const get=n=>parseInt(bits.slice(i,i+=n),2)
 if(get(11)!==0x596)return null
 const model=models[get(3)],w=get(12),h=get(11),cols=get(9),rows=get(7)
 const mode=w?w+'x'+h:modes[h],grid=cols?cols+'x'+rows:grids[rows]
 const color=colors[get(3)],choice={stop:ids[get(4)],amount:get(7),motion:!!get(1)}
 const view=views[get(2)],graphics=!!get(1),snow=get(6)
 if(snow!==63)choice.snowHz=snow
 if(choice.stop==='custom'){
  const base=ids[get(4)],previous=ids[get(4)],amount=get(7),edits={}
  for(let field of fields){
   const n=field==='period'?8:7,x=get(n)
   if(x!==2**n-1)edits[field]=n===8?x/10:x
  }
  choice.custom={base,amount,edits};choice.previous=previous
 }
 return {version:1,model,mode,grid,color,choice,view,graphics}
}
