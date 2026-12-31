// Integrate a horizontal step blurred by the spot, then neighbouring Gaussian
// traces, at the *final* projected position. The footprint includes curvature.
// The beam is measured in fractions of the original line spacing. Projection
// changes the footprint, never the number of traces or groups across the tube.
export const optics={
  shader:`
uniform vec4 crop,spot,wires;
uniform vec3 borderLevel;
float cdfSpot(float t){
 float s=abs(t);
 return .5+sign(t)*.5*(1.-exp(-s*(1.598+s*(.07+.085*s))));
}
vec3 traceRow(vec3 x,float y,vec2 n){
 return mix(sampleSource(vec2(x.x,y)/n),sampleSource(vec2(x.y,y)/n),x.z);
}
// Keep the grille on the glass. Return the active raster coordinate so the
// diffuse light and the sharp beam are projected from the same source point.
vec3 traceLight(vec2 glass,vec2 span,out vec2 st){
 st=(glass-.5)/spot.z+.5;
 span/=spot.z;
 vec2 n=vec2(textureSize(source,0)),p=st*n-.5;
 vec2 footprint=max(span*n,vec2(.0001));
 vec2 sigma=sqrt(spot.xy*spot.xy+footprint*footprint/12.);
 vec2 centre=floor(p+.5);
 float d=p.x-centre.x;
 float a=cdfSpot((-.5-d)/sigma.x),b=cdfSpot((d-.5)/sigma.x);
 // Two linear fetches integrate the nearest three digital samples.
 float x0=centre.x+.5-a/max(.0001,1.-b),x1=centre.x+1.5;
 // Merge the traces above and below in the same way. A tight spot leaves
 // under 1/1000 of its light two traces away, so drop those there.
 float e=p.y-centre.y;
 vec3 v;
 float total;
 if(sigma.y<.4){
   vec3 t=(vec3(-1.,0.,1.)-e)/sigma.y,w=exp(-.5*t*t);
   float near=w.x+w.y;
   v=near*traceRow(vec3(x0,x1,b),centre.y+.5-w.x/near,n)+w.z*traceRow(vec3(x0,x1,b),centre.y+1.5,n);
   total=near+w.z;
 }else{
   vec4 t=(vec4(-2.,-1.,1.,2.)-e)/sigma.y,w=exp(-.5*t*t);
   float o=exp(-.5*e*e/(sigma.y*sigma.y)),up=w.x+w.y,down=w.z+w.w;
   v=o*traceRow(vec3(x0,x1,b),centre.y+.5,n)+up*traceRow(vec3(x0,x1,b),centre.y-.5-w.x/max(up,1e-9),n)
     +down*traceRow(vec3(x0,x1,b),centre.y+1.5+w.w/max(down,1e-9),n);
   total=o+up+down;
 }
 // Preserve DC under minification and suppress frequencies past Nyquist.
 float visibility=1.-smoothstep(.30,.57,footprint.y);
 v*=mix(1./max(.0001,total),.39894228/sigma.y,visibility);
 if(max(footprint.x,footprint.y)>1.05){
   vec3 sum=vec3(0);
   for(int j=0;j<4;j++)for(int i=0;i<4;i++)
     sum+=sampleSource(st+(vec2(i,j)-1.5)*.25*span);
   v=mix(v,sum/16.,smoothstep(1.05,2.,max(footprint.x,footprint.y)));
 }
 vec2 edge=(.5-abs(st-.5))/max(span,1./n);
 v=mix(borderLevel,v,smoothstep(-.5,.5,min(edge.x,edge.y)));
 if(wires.x>0.){
   float t=glass.x*wires.y*6.2831853;
   float coverage=1.-smoothstep(.26,.51,wires.y*span.x);
   float gap=1.-.40*cos(t);
   vec3 phosphor=1.+wires.z*.55*cos(t+vec3(0.,2.0944,4.18879));
   v*=mix(vec3(1.),gap*phosphor,wires.x*coverage);
 }
 return v;
}`,
  set(renderer,pr,p){
    const g=renderer.gpu.gl,v=p.video;
    const at=k=>renderer.location(pr,k);
    g.uniform4fv(at('crop'),p.crop??[0,0,1,1]);
    const mono=v.model==='mac-128k';
    // A modest refocus on dense signals. Keep some loss of resolving power.
    const sx=(mono ? .205 : .26)*v.sx**.46,sy=(mono ? .342 : .355)*v.sy**.46;
    g.uniform4f(at('spot'),sx,Math.max(.216,sy*(1-.64*(p.scan??0))),p.flat?1:v.span,0);
    g.uniform3fv(at('borderLevel'),p.display==='paper'?[.55,.54,.50]:
      v.model==='commodore-1702'&&p.display==='clean'?[.022,.019,.223]:[0,0,0]);
    const groups=v.model==='ibm-5153'?520:v.model==='commodore-1702'?315:360;
    g.uniform4f(at('wires'),p.grille??0,groups,p.display==='clean'?1:0,0);
  }
};
