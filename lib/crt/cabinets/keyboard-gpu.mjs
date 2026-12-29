import {travel,stride,keySlots} from './keyboard-model.mjs';

const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in vec2 uv;
layout(location=4) in vec3 part;
uniform vec4 camera;
uniform vec3 deck;
uniform bool shadowPass;
uniform float frameHeight,frameWidth;
uniform float stroke[${keySlots}];
out vec3 P,N,base,light;
out vec2 st;
out float cavity;
flat out int kind,code;
void main(){
  code=int(part.x);
  kind=int(part.y);
  // The key opening occludes more ambient light at the bottom of travel.
  cavity=part.z*(1.-stroke[code]*.18);
  P=point-deck*stroke[code];
  N=normal; base=color; st=uv;
  // Parallel area light, above and to the left of the keyboard.
  light=vec3((P.x+.69*P.y)/(frameWidth>1.5?35.:27.)+.5,(P.z+.43*P.y)/11.+.05,1.-P.y/5.);
  if(shadowPass){
    gl_Position=vec4(2.*light-1.,1.);
  }else{
    float w=camera.y-P.z;
    vec2 pos=camera.x*vec2(P.x,camera.z-P.y)/w;
    pos.y-=camera.w;
    gl_Position=vec4(2.*pos.x/frameWidth,1.-2.*pos.y/frameHeight,.3-P.z*.14,1.)*w;
  }
}`;
const fragment=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 P,N,base,light;
in vec2 st;
in float cavity;
flat in int kind,code;
uniform sampler2D legends;
uniform sampler2DShadow depth;
uniform vec4 camera;
uniform vec3 ink,spill;
uniform float polish;
uniform bool power;
uniform int hover;
out vec4 outColor;
float grain(vec3 p){
  p=fract(p*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
}
float visibility(float diffuse){
  float v=0.;
  float bias=.002+.008*(1.-diffuse);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
    v+=texture(depth,light+vec3(vec2(i,j)*.0011,-bias));
  return v/9.;
}
void main(){
  vec3 n=normalize(N);
  vec3 eye=normalize(vec3(0,camera.z,camera.y)-P);
  vec3 L=normalize(vec3(-.69,1.,-.43));
  float d=max(dot(n,L),0.);
  float sun=visibility(d);
  float rough=grain(floor(P*99.))-.5;
  vec3 albedo=base;
  if((kind==1||kind==4||kind==6)&&all(greaterThanEqual(st,vec2(0)))&&all(lessThanEqual(st,vec2(1)))){
    // Rotate the tall ADM plate into the long dimension of the atlas strip.
    vec2 label=kind==6?vec2(st.y,1.-st.x):st;
    vec2 uv=kind==1?(vec2(code%10,code/10)+.018+.964*st)*.1:vec2(label.x*.60,.90+.097*label.y);
    vec4 mark=texture(legends,uv);
    albedo=mix(albedo,kind==1?ink:mark.rgb,mark.a);
  }
  if(kind==2){
    float along=P.x+P.y*.22+.033*sin(P.z*1.7+P.x)+.01*sin(P.z*5.4+P.y)+rough*.006;
    albedo*=1.+.08*sin(along*52.)+.037*sin(along*89.)+.032*sin(along*181.);
  }
  if(kind==5&&P.z<0.&&abs(P.x)<9.78&&P.y>2.)albedo*=1.+.04*(-P.z);
  if(code==hover&&hover!=0)albedo*=1.08;
  float sky=.43+.261*n.y+.16*n.z-.071*n.x;
  vec3 lit=albedo*(vec3(.96,.97,1.)*sky+.48*d*sun*vec3(1.,.945,.84));
  vec3 r=reflect(-eye,n);
  float shine=pow(max(0.,dot(r,L)),16.)*.36*sun;
  float soft=pow(max(0.,dot(r,normalize(vec3(.32,.68,-.65)))),12.)*.15;
  float edge=pow(1.-clamp(dot(n,eye),0.,1.),4.)*.043;
  if(kind==1&&polish>0.){
    // Long studio reflection crossing the scooped double-shot plastic.
    float strip=exp(-860.*pow(abs(r.y-.875+.23*r.x),2.));
    shine+=polish*(.30*strip+.105*pow(max(r.y,0.),45.)+.4*edge);
  }
  // Lightly textured vinyl catches a quieter highlight than a keycap.
  if(kind==7){shine*=.26;soft*=.24;lit*=.76+.14*max(n.y,0.);}
  lit+=vec3(1.,.96,.89)*(shine+soft+edge);
  lit+=spill*max(0.,1.-P.z*.15)*(.18+.21*n.y);
  lit*=cavity*(1.+rough*.048);
  if(kind==3&&power)lit=base*(.77+.5*n.y)+vec3(.39,.31,.215)*smoothstep(.5,.97,n.y);
  float alpha=kind==5?smoothstep(-1.43,1.55,P.z):1.;
  outColor=vec4(lit*alpha,alpha);
}`;

function program(gl,fs){
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}

// One atlas per keyboard. Only the ink is textured. Bevels, dishes, legends'
// supporting surfaces, wells and shadows follow the real triangles.
function plate(c,id){
  const fill=(color)=>{c.fillStyle=color;c.fillRect(0,0,960,160);};
  if(id==='ibm-5153'){
    fill('#d2cfc0');
    c.fillStyle='#212530';c.font='900 110px Georgia';c.fillText('IBM',209,85,340);
    c.fillStyle='#d2cfc0';
    for(let i=0;i<7;i++)c.fillRect(12,48+i*10,390,3);
    c.fillStyle='#222526';c.textAlign='left';c.font='bold 43px Arial';
    c.fillText('Personal Computer',417,56,510);
    c.font='37px Arial';c.fillText('KEYBOARD',417,111,510);
    return true;
  }
  if(id==='commodore-1702'){
    fill('#372d25');
    c.font='bold 92px Arial';c.fillStyle='#e2daca';c.fillText('commodore',282,84,493);
    ['#d44226','#e7782d','#f2bf40','#79a851','#399da4','#426bbc'].forEach((band,i)=>{
      c.fillStyle=band;c.fillRect(555,23+i*19,233,18);
    });
    c.font='bold 103px Arial';c.fillStyle='#ddd0b6';c.fillText('64',870,88,121);
    return true;
  }
  if(id==='aster-73'){
    fill('#b4a07d');c.fillStyle='#2c241d';c.font='italic bold 109px Georgia';
    c.fillText('Aster',266,84,441);
    c.fillRect(483,26,4,108);
    c.font='bold 39px Arial';c.fillText('MODEL 73',717,57);
    c.font='34px Arial';c.fillText('SOLID STATE',717,109);
    return true;
  }
  if(id==='dec-vt100'){
    fill('#222228');
    c.fillStyle='#cec9bf';
    c.font='13px Arial';
    ['ON LINE','LOCAL','KBD LOCKED','L1','L2','L3','L4'].forEach((label,i)=>
      c.fillText(label,480+(i-3)*107,70));
    c.font='bold 14px Arial';
    ['SET /|CLEAR TAB','CLEAR ALL|TABS','LINE /|LOCAL','SET-UP|A/B','TOGGLE|1/0',
      'TRANSMIT|SPEED','RECEIVE|SPEED','80/132|COLUMNS','RESET'].forEach((label,i)=>{
      label.split('|').forEach((line,j)=>c.fillText(line,63+101*i,113+j*20,94));
    });
    return true;
  }
  if(id==='adm-3a'){
    // Blue silk screen on the tall removable DIP switch cover.
    fill('#d2e4e6');c.translate(0,155);c.rotate(-Math.PI/2);c.scale(1.55,960/340);c.fillStyle=c.strokeStyle='#446585';
    c.lineWidth=1.5;c.beginPath();c.ellipse(50,49,37,35,0,0,2*Math.PI);c.stroke();
    c.fill(new Path2D('M26 27 H36 L34 30 V64 Q49 66 64 61 Q48 72 26 70 L28 67 V30 Z'));
    c.fill(new Path2D('M59 34 C43 21 32 35 50 42 C78 52 48 73 37 56 V49 C48 66 67 54 46 47 C27 39 40 22 59 26 Z'));
    c.fillRect(64,39,6,25);c.beginPath();c.arc(67,30,3.6,0,Math.PI*2);c.fill();
    c.beginPath();c.moveTo(30,71);c.quadraticCurveTo(55,78,72,61);c.stroke();
    // The three script capitals descend diagonally, with open hairline loops.
    for(const d of [
      'M7 162 C4 148 17 145 14 155 C8 165 7 151 11 153 M6 162 Q17 175 32 122 M17 148 L34 148',
      'M28 211 C29 202 37 210 30 214 C17 214 41 207 49 174 M40 173 C16 188 38 199 39 186',
      'M53 248 C42 234 58 221 58 236 C54 242 52 231 55 232 M53 248 Q62 254 70 211 M92 210 Q89 261 99 235'
    ])c.stroke(new Path2D(d));
    for(const d of [
      'M25 160 Q28 122 34 121 C33 153 35 164 40 153 Q33 171 25 160',
      'M45 174 Q59 166 62 180 Q68 212 32 213 Q62 202 53 178 L40 175',
      'M67 239 Q67 192 76 209 L76 241 Q87 192 93 211 L90 244 Q84 249 86 220 Q76 276 71 221 L68 245'
    ])c.fill(new Path2D(d));
    c.font='italic 22px "Snell Roundhand", "Apple Chancery", cursive';
    c.fillText('Information',50,283,88);c.fillText('Displays',50,309,83);
    return true;
  }
  if(id==='mac-128k'){
    c.scale(6,1);fill('#daccb1');
    // A lightly debossed mark, without the enamel of the front badge.
    for(const [dy,color] of [[4,'#fff4d8'],[-4,'#a09079'],[0,'#dacbb0']]){
      c.save();c.translate(80,86+dy);c.fillStyle=color;
      c.beginPath();c.moveTo(0,-36);
      c.bezierCurveTo(-55,-64,-61,8,-25,40);
      c.bezierCurveTo(-13,50,-7,34,6,40);
      c.bezierCurveTo(26,52,36,32,43,16);
      c.bezierCurveTo(20,6,24,-19,40,-27);
      c.bezierCurveTo(27,-46,14,-41,0,-36);c.fill();
      c.beginPath();c.ellipse(8,-53,15,7,-.85,0,2*Math.PI);c.fill();c.restore();
    }
    return true;
  }
  return false;
}

function atlas(keys,id,title){
  const tile=160,canvas=document.createElement('canvas');
  canvas.width=canvas.height=tile*10;
  const c=canvas.getContext('2d');
  c.textBaseline='middle';c.textAlign='center';
  keys.forEach(({name,size,shift,legend,depth,guide},i)=>{
    if(name==='Space')return;
    c.save();
    c.translate(((i+1)%10+.5)*tile,(Math.floor((i+1)/10)+.5)*tile);
    if(legend){
      const mac=id==='mac-128k',arrow='←↑→↓'.includes(name);
      const w=(size-.3)*158,h=(depth-.27)*158;
      c.scale(154/w,154/h);
      c.textAlign=mac?'left':'center';
      const text=mac?legend:legend.toUpperCase();
      const lines=text.split('|'),paired=shift||guide;
      const x=mac?17-w/2:0;
      const print=(s,y,px)=>{
        c.font='bold '+px+'px Arial, sans-serif';
        c.fillText(s,x,y,w-(mac?32:12));
      };
      const px=arrow?68:text.length>1?(mac?28:31):mac?43:52;
      if(legend==='XMIT LINE'){
        c.rotate(Math.PI/2);c.font='bold 31px Arial';c.fillText(legend,0,0,h-40);c.restore();return;
      }
      if(paired)print(guide??shift,-26,guide?.length>1?28:43);
      lines.forEach((s,j)=>print(s,paired?22:mac?-21:(j-(lines.length-1)/2)*33,px));
      c.restore();
      return;
    }
    const narrow=name.length>1,arrow='←↑→↓⌫'.includes(name);
    const upper=id==='ibm-5153'||id==='terminal-74';
    c.scale(.81/(size-.31),1.12);
    c.font='bold '+(narrow?45:arrow?75:upper?56:61)+'px Arial, sans-serif';
    const offset=upper&&!arrow&&!narrow?-19:0;
    c.fillText(name,shift?-21:offset,shift?10:upper?-6:0,(size-.34)*143);
    if(shift){c.font='bold 38px Arial';c.fillText(shift,28,-22,35);}
    c.restore();
  });
  c.translate(0,tile*9);
  if(plate(c,id))return canvas;
  c.fillStyle='#272726';c.fillRect(0,0,960,160);
  c.fillStyle='#da6932';c.fillRect(48,33,96,94);
  c.textAlign='left';c.fillStyle='#eee7c9';
  c.font='bold 83px Arial';c.fillText(title,197,86,720);
  return canvas;
}

export function keyboardRenderer(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl)return null;
  const programs=[program(gl,'#version 300 es\nvoid main(){}'),program(gl,fragment)];
  const vertices=gl.createBuffer(),indices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  let offset=0;
  [3,3,3,2,3].forEach((size,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*Float32Array.BYTES_PER_ELEMENT,offset);
    offset+=Float32Array.BYTES_PER_ELEMENT*size;
  });
  const lamp=gl.createFramebuffer(),depth=gl.createTexture(),labels=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1536,768);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,lamp);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Keyboard shadow buffer unavailable');
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,labels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  gl.enable(gl.DEPTH_TEST);
  let count;
  function upload(m,id,title){
    count=m.indices.length;
    gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas(m.keys,id,title));
    gl.generateMipmap(gl.TEXTURE_2D);
    for(const p of programs){
      gl.useProgram(p);
      gl.uniform4fv(gl.getUniformLocation(p,'camera'),m.camera);
      gl.uniform1f(gl.getUniformLocation(p,'frameWidth'),m.frameWidth);
      gl.uniform1f(gl.getUniformLocation(p,'frameHeight'),m.frameHeight);
      const h=travel/Math.hypot(1,m.slope);
      gl.uniform3f(gl.getUniformLocation(p,'deck'),0,h,m.slope*h);
      gl.uniform1i(gl.getUniformLocation(p,'shadowPass'),p===programs[0]);
    }
    const p=programs[1],ink=m.finish.legend;
    gl.uniform1f(gl.getUniformLocation(p,'polish'),m.finish.polish??(id==='dec-vt100'?1:id==='adm-3a'?.48:.18));
    gl.uniform3f(gl.getUniformLocation(p,'ink'),(ink>>16)/255,(ink>>8&255)/255,(ink&255)/255);
    gl.uniform1i(gl.getUniformLocation(p,'depth'),1);
  }
  function draw(strokes,hover,spill,power,shadow){
    if(!count||gl.isContextLost())return;
    for(const p of programs){
      const first=p===programs[0];
      if(first&&!shadow)continue;
      gl.bindFramebuffer(gl.FRAMEBUFFER,first?lamp:null);
      gl.viewport(0,0,first?1536:canvas.width,first?768:canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.useProgram(p);
      gl.uniform1fv(gl.getUniformLocation(p,'stroke[0]'),strokes);
      if(!first){
        gl.uniform1i(gl.getUniformLocation(p,'hover'),hover);
        gl.uniform1i(gl.getUniformLocation(p,'power'),power);
        gl.uniform3fv(gl.getUniformLocation(p,'spill'),spill);
      }
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    }
  }
  return {upload,draw};
}
