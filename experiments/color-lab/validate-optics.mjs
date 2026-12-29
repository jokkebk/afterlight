import {GPU} from '../spatial-lab/gpu.mjs';
import {metrics} from '../spatial-lab/model.mjs';
import {Optics} from './optics.mjs';
import {opticsReference} from './optics-model.mjs';
export async function validateOptics(canvas,status){const cases=[];const configs=[
 {name:'independent housing light / dark room',shape:'sphere',w:67,h:51,curvature:.55,glass:.45,scatter:0,bounce:1,room:0,frame:true,exposure:1.3},
 {name:'scatter without housing light',shape:'cylinder',w:59,h:43,curvature:.9,glass:.8,scatter:1,bounce:0,room:.2,frame:true,exposure:.6},
 {name:'fully black dark room with housing',shape:'sphere',w:63,h:45,curvature:1,glass:1,scatter:1,bounce:1,room:0,frame:true,exposure:1},
 {name:'cylindrical glass and bezel',shape:'cylinder',w:65,h:49,curvature:.7,glass:.8,spill:.3,frame:true,exposure:1},
 {name:'cylindrical maximum / black reflection',shape:'cylinder',w:61,h:47,curvature:1,glass:1,spill:.4,frame:true,exposure:0},
 {name:'bare linear identity',w:32,h:24,curvature:0,glass:0,spill:0,frame:false,exposure:.7},
 {shape:'sphere',name:'spherical glass and recessed bezel',w:64,h:48,curvature:.35,glass:.3,spill:.35,frame:true,exposure:1},
 {shape:'sphere',name:'maximum spherical curvature / fractional blur size',w:53,h:41,curvature:1,glass:1,spill:1,frame:true,exposure:.8},
 {name:'unframed curved surface',w:57,h:43,curvature:.7,glass:.4,spill:.8,frame:false,exposure:1.2},
 {name:'room reflection on black',w:64,h:48,curvature:.4,glass:.9,spill:.7,frame:true,exposure:0},
 {name:'dark room / black phosphor',w:32,h:24,curvature:.4,glass:0,spill:1,frame:false,exposure:1}
];for(const p of configs){status(p.name);await new Promise(r=>setTimeout(r,0));const {w,h}=p,src=new Float32Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;src[i]=p.name.includes('black')?0:x<w/2?.85:.05;src[i+1]=p.name.includes('black')?0:y<h/2?.08:.65;src[i+2]=p.name.includes('black')?0:((x+y)%7===0?1.4:.12);src[i+3]=1;}
 let gpu,optics;try{gpu=new GPU(canvas,{sourceWidth:w,sourceHeight:h});gpu.resize(w,h);optics=new Optics(gpu);gpu.upload(gpu.output.t,w,h,src);optics.render(gpu.output.t,p,p.exposure);optics.draw();const m=metrics(opticsReference(src,w,h,p,p.exposure),optics.read());cases.push({name:p.name,parameters:p,...m,pass:m.maxAbsolute<.00005});}finally{optics?.dispose();gpu?.dispose();}}
 return cases;
}
