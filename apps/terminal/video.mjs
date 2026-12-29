// Active signals. Glass shape, beam width and colour selection live separately.
// The two invented desks are design choices. Mac text includes one leading row.
export const signals={
  'mac-128k':[512,342,80,24,16,15],
  'dec-vt100':[800,240,80,24],
  'adm-3a':[560,216,80,24],
  'commodore-1702':[320,200,40,25],
  'ibm-5153':[640,200,80,25],
  'aster-73':[560,216,80,24],
  'terminal-74':[800,264,80,24]
};
export const scales=[1,1.25,1.5,2];
export const names=['Museum','Everyday','Workstation','Double'];
export const grids={80:[80,24],96:[96,30],120:[120,36],132:[132,24]};
export function modes(id){
  const [w,h,cols,rows]=signals[id];
  const list=scales.map((s,i)=>({id:String(s),name:names[i],width:Math.round(w*s),
    height:Math.round(h*s),cols:Math.round(cols*s),rows:Math.round(rows*s)}));
  if(id==='dec-vt100')list.push({id:'wide',name:'132 · AVO',width:1188,height:240,cols:132,rows:24});
  if(id==='ibm-5153')list.push({id:'ega',name:'EGA study',width:640,height:350,cols:80,rows:25},
    {id:'vga',name:'VGA study',width:640,height:480,cols:80,rows:30});
  return list;
}
// Saved setups may carry an exact 700- or 1188-sample raster from
// another machine. The custom input still steps in groups of eight.
const canonical=new Set(Object.keys(signals).flatMap(id=>modes(id).map(m=>m.width+'x'+m.height)));
const limit=(v,min,max)=>Math.min(max,Math.max(min,v));
function pair(value){
  if(typeof value==='string'&&/^[1-9]\d{1,3}x[1-9]\d{1,3}$/.test(value))return value.split('x').map(Number);
}
export function video(id,mode='1',grid='auto'){
  const list=modes(id);
  const [w,h,c,r,mx=0,my=0]=signals[id];
  const custom=pair(mode);
  let m=list.find(m=>m.id===mode)??list[0];
  if(custom){
    const [width,height]=custom;
    if(width>=320&&width<=2048&&(width%8===0||canonical.has(mode))&&height>=200&&height<=1200)
      m={id:mode,name:'Custom',width,height,cols:limit(Math.round(width*c/w),40,300),rows:limit(Math.round(height*r/h),10,120)};
  }
  const exact=pair(grid);
  if(!Object.hasOwn(grids,grid)&&grid!=='native'&&!(exact&&exact[0]>=40&&exact[0]<=300&&exact[1]>=10&&exact[1]<=120))grid='auto';
  const [cols,rows]=grid==='native'?[c,r]:grid==='auto'?[m.cols,m.rows]:exact??grids[grid];
  const x=Math.round(mx*m.width/w),y=Math.round(my*m.height/h);
  const span=id==='mac-128k'?1:.906;
  return {...m,span,model:id,cols,rows,x,y,aw:m.width-2*x,ah:m.height-2*y,
    grid,sx:m.width/w,sy:m.height/h};
}
export function layoutVideo({model,mode,grid},width,height){
  const v=video(model,mode,grid);
  if(grid!=='fit')return v;
  const cols=limit(Math.floor(width/11),40,v.cols),rows=limit(Math.floor(height/22),10,v.rows);
  return video(model,mode,cols+'x'+rows);
}
// Each fractional pitch has integer cell boundaries, shared with hit testing.
export function bounds(v,axis){
  const [start,size,count]=axis==='x'?[v.x,v.aw,v.cols]:[v.y,v.ah,v.rows];
  return Array.from({length:count+1},(_,i)=>start+Math.round(i*size/count));
}
export function coordinate(p,edges){
  const n=edges.length-1;
  let i=Math.floor((p-edges[0])*n/(edges[n]-edges[0]));
  i=Math.max(0,Math.min(n-1,i));
  if(i&&p<edges[i])i--;
  if(i<n-1&&p>=edges[i+1])i++;
  return (i+(p-edges[i])/(edges[i+1]-edges[i]))/n;
}
