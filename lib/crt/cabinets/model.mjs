// Fixed-camera geometry contract shared with the offline Blender authoring scene.
// Off-axis framing keeps the face upright while exposing a little of the roof.
// The ray starts at the elevated eye and crosses the frame in the Z=0 plane.
export function project([x,y,z],{distance,viewWidth,viewHeight,eyeY=0,aimY=0}){
  const k=distance/(distance-z);
  return [.5+x*k/viewWidth,.5-(eyeY-aimY+(y-eyeY)*k)/viewHeight];
}
// Coordinates refer to the scanned picture. An unscanned strip of faceplate
// can be visible, so points on the glass can lie outside the unit square.
export function screenUV(u,v,{camera:c,tube:t}){
  const {distance:D,eyeY=0,aimY=0}=c,R=t.radius;
  const ray=[(u-.5)*c.viewWidth,(.5-v)*c.viewHeight+aimY-eyeY,-D];
  const o=[-t.center[0],eyeY-t.center[1],D-t.center[2]+R];
  if(t.shape!=='sphere')throw Error('This bake contract currently supports spherical tubes.');
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),a=dot(ray,ray),b=2*dot(o,ray),cc=dot(o,o)-R*R,disc=b*b-4*a*cc;
  if(disc<0)return null;
  const f=2*cc/(-b+Math.sqrt(disc));
  const [w,h]=t.rasterSize??t.size;
  return [(f*ray[0]+o[0])/w+.5,.5-(f*ray[1]+o[1])/h];
}
export function checkManifest(p){
 const raster=p.tube?.rasterSize;
 if(raster&&(!Array.isArray(raster)||raster.length!==2||
    !raster.every((v,i)=>Number.isFinite(v)&&v>0&&v<=p.tube.size[i])))throw Error('Raster must fit the glass.');
 if(p.version!==1||p.units!=='mm'||p.tube.shape!=='sphere')throw Error('Unsupported cabinet geometry contract.');for(const v of [...p.frontSize,...p.tube.size,p.tube.radius,p.camera.distance,p.camera.viewWidth,p.camera.viewHeight])if(!Number.isFinite(v)||v<=0)throw Error('Invalid cabinet dimensions.');if(p.bake.basisGrid[0]!==4||p.bake.basisGrid[1]!==3)throw Error('Unsupported lighting basis.');if(p.camera.viewWidth/p.camera.viewHeight!==p.bake.output[0]/p.bake.output[1])throw Error('Camera and output aspect disagree.');return p;}
export function composeLight(roomRGB,emission,responses,regionColors,{room=1,bounce=1,glass=1,mask=0,power=true}={}){return roomRGB.map((v,c)=>v*room*(1-mask+mask*glass)+(power?emission[c]*mask*.96:0)+(power?responses.reduce((s,r,i)=>s+r[c]*regionColors[i][c],0)*bounce:0));}
