// Imagined reading environments. Dates describe aesthetics, not calibrated models.
export const LOOKS=[
 {id:'green',name:'Green room',era:'70s',cabinet:'ibm-5153',ink:'#ccffd3',accent:'#e0ffe6',background:'#000500',focus:.8,display:'green',signal:'rgb',width:480,height:360,font:'mono',size:20,brightness:1.15,spread:.55,room:.1,glass:.25},
 {id:'amber',name:'Amber archive',era:'70s',cabinet:'ibm-5153',ink:'#fff0ca',accent:'#fff8e9',background:'#070200',focus:1.2,display:'amber',signal:'rgb',width:480,height:360,font:'mono',size:20,brightness:1.2,spread:.8,room:.22,glass:.3},
 {id:'paperwhite',name:'Paperwhite',era:'80s',cabinet:'ibm-5153',ink:'#d5dfd7',accent:'#f0f2db',background:'#010405',focus:.7,display:'clean',signal:'rgb',width:640,height:480,font:'mono',size:20,brightness:.86,spread:.35,room:.55,glass:.1},
 {id:'color',name:'Color terminal',era:'80s',cabinet:'ibm-5153',ink:'#6ce3e7',accent:'#ffa362',background:'#070e29',focus:.9,display:'rgb',signal:'rgb',width:480,height:360,font:'mono',size:20,brightness:1.2,spread:.6,room:.32,glass:.2},
 {id:'home',name:'Home computer',era:'80s',cabinet:'commodore-1702',ink:'#bfc0ff',accent:'#e2daff',background:'#322977',focus:1.1,display:'soft',signal:'pal',width:320,height:200,font:'mono',size:21,brightness:1.2,spread:.8,room:.22,glass:.2},
 {id:'workbench',name:'Workbench',era:'late 80s',cabinet:'commodore-1702',ink:'#1d2850',accent:'#203983',background:'#b6becc',focus:.7,display:'rgb',signal:'rgb',width:640,height:480,font:'sans',size:21,brightness:.98,spread:.35,room:.55,glass:.1},
 {id:'office',name:'Office hours',era:'90s',cabinet:'silver',ink:'#344039',accent:'#325852',background:'#d1d5c5',focus:1.3,display:'clean',signal:'rgb',width:768,height:576,font:'serif',size:22,brightness:.93,spread:.2,room:.65,glass:.08},
 {id:'midnight',name:'Midnight',era:'now',cabinet:'dark',ink:'#b8b6f2',accent:'#f5a5cf',background:'#130b29',focus:1.2,display:'clean',signal:'rgb',width:480,height:360,font:'sans',size:22,brightness:1.15,spread:.85,room:.06,glass:.3},
 {id:'afterlight',name:'Afterlight',era:'now',cabinet:'dark',ink:'#d8dfcd',accent:'#dabc8d',background:'#010503',focus:.7,display:'clean',signal:'rgb',width:768,height:576,font:'serif',size:23,brightness:.93,spread:.2,room:.38,glass:.08}
];
export const READING_RECTS={'ibm-5153':[.125,.218,.665,.542],'commodore-1702':[.148,.146,.704,.58],silver:[.055,.065,.89,.86],dark:[.045,.055,.91,.87]};

// Raster density is independent of phosphor character and the cabinet choice.
export function readingResolution(look,mode,width){
 const tier=mode==='auto'?(width<620?'small':width<900?'medium':'large'):mode;
 const index=['small','medium','large'].indexOf(tier),sizes=look.width<=320?[320,640,960]:look.width<=480?[480,640,960]:[640,768,960];
 const w=sizes[index];return {tier,width:w,height:Math.round(w*look.height/look.width),typeWidth:[600,760,920][index]};
}
