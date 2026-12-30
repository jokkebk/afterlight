import plates from './media/projection.mjs';

// Front width in mm, nominal label pitch in mm. Blender projects each actual
// label separately since the rear slots are farther away from the viewer.
const models={
  'commodore-1702':[111,17],
  'mac-128k':[108,16],
  'ibm-5153':[152,20.5],
  'dec-vt100':[133,19.5],
  'adm-3a':[119,21],
  'aster-73':[186,23],
  'terminal-74':[125,19]
};

export function fitMedia(id,width,limit){
  const [mm,pitch]=models[id];
  const sizes=plates[id];
  let max=sizes.length;
  while(max&&width*(sizes[max-1].height-.12)>limit)max--;
  return {max,width,pitch:width*pitch/mm};
}

export function deskSpace({id,frontSize,camera},picture,view,visible,pad){
  const scale=picture.width/camera.viewWidth;
  const left=id==='adm-3a',vt=id==='dec-vt100';
  const mid=(view.left+view.right)/2+(left&&pad ? .15*picture.width : 0);
  const baseline=picture.top+picture.height*(left ? .877 : vt ? .935 : .982);
  const half=Math.max(frontSize[0]*scale/2,picture.width*.47);
  // Stay behind the ADM keypad, beyond the VT's coiled cable and clear of
  // the projected sides of the cabinets. No change to stage or PTY geometry.
  const room=(left?mid-view.left:view.right-mid)-half;
  const gap=picture.width*(vt ? .082 : .048);
  const [mm,pitch]=models[id];
  const largest=plates[id].at(-1);
  const pitches=largest.rows.slice(1).map((r,i)=>largest.rows[i][1]-r[1]);
  const floor=Math.ceil(23/Math.min(pitch/mm,...pitches));
  // The ADM keyboard lives inside its housing. The VT's keybed uses
  // less of the transparent margin than the other detached keyboards.
  // Base this on the largest stack so adding a tab never moves the screen.
  const spare=left?view.right-mid-.52*picture.width-10:mid-view.left-(vt ? .60 : .67)*picture.width-10;
  const shift=Math.floor(Math.max(0,Math.min(.1*picture.width,spare,floor+32+gap-room)));
  const limit=Math.min(picture.height*.68,baseline-view.top-64);
  const target=Math.min(mm*scale,limit/(largest.height-.12));
  const width=Math.floor(Math.min(264,Math.max(floor+10,target),room+shift-gap-18));
  if(width<floor+(visible?0:7))return;
  const x=Math.round(mid+(left?-1:1)*(half+gap+Math.min(16,(room+shift-gap-width-18)/2)-shift)-(left?width:0));
  const size=fitMedia(id,width,limit);
  if(size.max>=2)return {...size,x,shift:left?shift:-shift,baseline:Math.round(baseline)};
}

// A single, pre-lit Cycles render per occupancy. The two mechanical selectors
// also have an all-pressed strip packed at the right. Clip it at the halfway
// points between adjacent rows, keeping the very same perspective and light.
export function artwork(id,space,count,selected){
  const {width,pitch}=space;
  const {height:h,atlas,rows}=plates[id][count-1];
  const height=(h-.12)*width;
  const labels=rows.map(([x,y,w])=>({
    center:height-y*width,left:Math.max(0,x-w/2)*width,right:(1-x-w/2)*width
  }));
  const center=labels[selected].center;
  const from=selected?(center+labels[selected-1].center)/2:center-pitch*.56;
  const to=selected<count-1?(center+labels[selected+1].center)/2:center+pitch*.56;
  const fade=width*.007;
  return {width,height,labels,atlas,
    url:new URL('./media/'+id+'-'+count+'.webp',import.meta.url).href,
    strip:atlas>1.5?`linear-gradient(transparent ${from}px,black ${from+fade}px,black ${to-fade}px,transparent ${to}px)`:null};
}
