import {fixture} from '../spatial-lab/model.mjs';
import {SOURCE_WIDTH as W,SOURCE_HEIGHT as H} from './model.mjs';
const textFixture=fixture('mono');
export function makeSource(scene='orbit',hz=60,brightness=.85,tint='green') {
  const color={green:[.36,1,.53],amber:[1,.55,.16],ice:[.40,.76,1]}[tint];
  return {width:W,height:H,hz,frame(k) {
    const data=new Float32Array(W*H*4),t=k/hz;
    const dot=(x,y,v=1)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;const i=(y*W+x)*4;for(let c=0;c<3;c++)data[i+c]=Math.max(data[i+c],v*brightness*color[c]);data[i+3]=1;};
    const line=(x0,y0,x1,y1,v)=>{const steps=Math.ceil(Math.hypot(x1-x0,y1-y0)*2);for(let n=0;n<=steps;n++){const q=steps?n/steps:0;dot(x0+(x1-x0)*q,y0+(y1-y0)*q,v);}};
    if(scene==='orbit') {
      // A rasterized wireframe, not a vector-event source.
      for(let x=12;x<181;x+=12)dot(x,60,.15);
      for(let y=12;y<110;y+=12)dot(96,y,.15);
      for(let ring=0;ring<3;ring++){
        let prev;
        for(let i=0;i<=100;i++){
          const a=i/100*Math.PI*2,angle=t*.65+ring*Math.PI/3;
          const x=Math.cos(a)*61,y=Math.sin(a)*16;
          const point=[96+x*Math.cos(angle)-y*Math.sin(angle),60+(x*Math.sin(angle)+y*Math.cos(angle))*.72];
          if(prev)line(...prev,...point,.24);prev=point;
        }
        const a=t*(1.8+ring*.24)+ring*2.1,angle=t*.65+ring*Math.PI/3;
        const x=Math.cos(a)*61,y=Math.sin(a)*16;
        const px=96+x*Math.cos(angle)-y*Math.sin(angle),py=60+(x*Math.sin(angle)+y*Math.cos(angle))*.72;
        for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++)dot(px+xx,py+yy,1);
      }
      line(91,60,101,60,.6);line(96,55,96,65,.6);
    }else if(scene==='arcade') {
      for(let x=8;x<W-8;x++) {dot(x,9,.2);dot(x,H-10,.2);}
      const x=16+(1-Math.cos(t*1.9))*.5*(W-32),y=20+(1-Math.cos(t*2.7+.7))*.5*(H-40);
      for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)dot(x+dx,y+dy,1);
      for(let j=-11;j<=11;j++){dot(10,60+Math.sin(t*2)*30+j,.6);dot(W-11,60+Math.sin(t*1.7+1)*30+j,.6);}
      for(let j=15;j<H-15;j+=6)line(96,j,96,j+2,.12);
    }else if(scene==='scroll') {
      const offset=Math.floor(t*27)%H;
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=textFixture[(((y+offset)%H)*W+x)*4];if(v)dot(x,y,v);}
    }else {
      for(let n=0;n<5;n++){
        const v=[.12,.3,.5,.75,1][n],x=22+n*37;
        line(x,22,x,65,v);line(x-8,85,x+8,85,v);
        dot(x,102,v);
      }
    }
    return {timestamp:k/hz,duration:1/hz,width:W,height:H,data};
  }};
}
