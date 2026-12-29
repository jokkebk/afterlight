// Authored, deterministic Canvas artwork; no external assets or generated imagery.
export function artwork(kind='landscape'){
 const canvas=document.createElement('canvas');canvas.width=960;canvas.height=720;const c=canvas.getContext('2d',{colorSpace:'srgb'});
 if(kind==='black'){c.fillStyle='#000';c.fillRect(0,0,960,720);return canvas;}
 if(kind==='grid'){c.fillStyle='#07141c';c.fillRect(0,0,960,720);c.lineWidth=2;c.strokeStyle='#597a83';for(let x=40;x<960;x+=80){c.beginPath();c.moveTo(x,20);c.lineTo(x,700);c.stroke();}for(let y=40;y<720;y+=80){c.beginPath();c.moveTo(20,y);c.lineTo(940,y);c.stroke();}c.strokeStyle='#d3e8dd';c.lineWidth=3;c.strokeRect(20,20,920,680);c.beginPath();c.arc(480,360,230,0,Math.PI*2);c.stroke();c.fillStyle='#edba82';c.font='24px monospace';c.fillText('GEOMETRY / 4:3',365,365);return canvas;}
 if(kind==='chart'){
  c.fillStyle='#080c12';c.fillRect(0,0,960,720);const colors=['#fff','#ffeb32','#23e6e6','#35dc53','#ee39d9','#ef413a','#3755ee','#111'];
  colors.forEach((v,i)=>{c.fillStyle=v;c.fillRect(40+i*110,50,110,230);});
  for(let row=0;row<4;row++){const g=c.createLinearGradient(40,0,920,0);g.addColorStop(0,'#000');g.addColorStop(1,['#fff','#ff4138','#38ff69','#416aff'][row]);c.fillStyle=g;c.fillRect(40,310+row*55,880,40);}
  for(let x=40;x<920;x+=8){c.fillStyle=x%16?'#fff':'#000';c.fillRect(x,560,8,55);}c.font='24px monospace';c.fillStyle='#b5c9d3';c.fillText('COLOR / RAMPS / DETAIL',40,665);return canvas;
 }
 const sky=c.createLinearGradient(0,0,0,520);sky.addColorStop(0,'#091738');sky.addColorStop(.45,'#494378');sky.addColorStop(.8,'#d67b8d');sky.addColorStop(1,'#ffc584');c.fillStyle=sky;c.fillRect(0,0,960,720);
 let seed=1985;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<120;i++){const x=random()*960,y=random()*330;c.fillStyle=`rgba(204,236,255,${.15+random()*.7})`;c.fillRect(x,y,1+random()*2,1+random()*2);}
 c.save();c.translate(680,198);c.rotate(-.35);c.strokeStyle='#c7c4df';c.lineWidth=13;c.beginPath();c.ellipse(0,0,143,32,0,Math.PI,2*Math.PI);c.stroke();
 const planet=c.createLinearGradient(-60,-80,40,85);planet.addColorStop(0,'#c0e3d6');planet.addColorStop(.4,'#71adb9');planet.addColorStop(1,'#3b526d');c.fillStyle=planet;c.beginPath();c.arc(0,0,78,0,Math.PI*2);c.fill();c.strokeStyle='#e3d5c9';c.lineWidth=13;c.beginPath();c.ellipse(0,0,143,32,0,0,Math.PI);c.stroke();c.restore();
 const ridge=(points,fill)=>{c.fillStyle=fill;c.beginPath();c.moveTo(0,720);points.forEach(p=>c.lineTo(...p));c.lineTo(960,720);c.closePath();c.fill();};
 ridge([[0,395],[91,325],[167,367],[285,243],[380,342],[467,304],[579,386],[700,349],[837,286],[960,374]],'#505372');
 ridge([[185,355],[285,243],[370,332],[297,295],[270,301],[253,288]],'#bfb7c2');
 ridge([[0,450],[127,403],[233,437],[340,396],[485,457],[652,417],[740,449],[866,403],[960,431]],'#263e59');
 const water=c.createLinearGradient(0,453,0,720);water.addColorStop(0,'#efb48e');water.addColorStop(.25,'#718a9c');water.addColorStop(.7,'#2b657a');water.addColorStop(1,'#17435f');c.fillStyle=water;c.fillRect(0,454,960,266);
 for(let i=0;i<230;i++){const y=459+random()*245,x=random()*960,w=4+random()*(y-450)*.4;c.fillStyle=i%3===0?'#c5b6a480':'#86cbca48';c.fillRect(x,y,w,1+random()*2);}
 ridge([[0,570],[86,551],[191,570],[272,601],[314,640],[389,661],[471,720]],'#102d3b');ridge([[612,720],[687,641],[755,604],[870,570],[960,591]],'#0e2736');
 const tree=(x,y,h)=>{c.fillStyle='#0b2632';c.fillRect(x-2,y-h,4,h);for(let i=0;i<5;i++){const yy=y-h+i*h*.14,ww=h*(.12+i*.027);c.beginPath();c.moveTo(x,yy);c.lineTo(x-ww,yy+h*.32);c.lineTo(x+ww,yy+h*.32);c.fill();}};
 for(const [x,y,h] of [[66,585,185],[146,583,128],[217,621,93],[817,625,122],[907,611,189],[950,630,120]])tree(x,y,h);
 c.fillStyle='#efe2c7';c.font='13px monospace';c.fillText('AFTERLIGHT  /  OFF-WORLD POSTCARD',40,42);c.font='italic 30px Georgia';c.fillText('Somewhere, 1985.',43,675);return canvas;
}
export function sample(image,w,h){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d',{colorSpace:'srgb',willReadFrequently:true});c.fillStyle='#000';c.fillRect(0,0,w,h);
 // Fit the entire input into a 4:3 display aperture, including nonsquare source pixels.
 const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height,aspect=iw/ih,aperture=4/3;
 const dw=aspect>aperture?w:w*aspect/aperture,dh=aspect>aperture?h*aperture/aspect:h;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(image,(w-dw)/2,(h-dh)/2,dw,dh);return c.getImageData(0,0,w,h).data;
}

// Held progressive test frames, in seconds; this does not model a CRT raster clock.
export function paintLight(canvas,seconds){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,a=seconds/24*Math.PI*2;
 const stretch=v=>Math.sign(v)*Math.sqrt(Math.abs(v));
 const x=w*(.5+.40*stretch(Math.cos(a))),y=h*(.5+.38*stretch(Math.sin(a)));
 const hue=(seconds*15+15)%360;c.fillStyle='#000';c.fillRect(0,0,w,h);
 const g=c.createRadialGradient(x,y,0,x,y,w*.22);
 g.addColorStop(0,`hsl(${hue} 100% 88%)`);g.addColorStop(.24,`hsl(${hue} 100% 65%)`);g.addColorStop(.58,`hsl(${hue} 100% 34%)`);g.addColorStop(1,'#000');
 c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#14202b';c.textAlign='center';c.font='16px monospace';c.fillText('A F T E R  H O U R S',w*.5,h*.5);c.textAlign='start';
 return canvas;
}
