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
 vec3 v=vec3(0);
 float total=0.;
 for(int i=-2;i<=2;i++){
   float y=centre.y+float(i),t=(p.y-y)/sigma.y;
   float w=exp(-.5*t*t);
   vec3 row=mix(sampleSource(vec2(x0,y+.5)/n),sampleSource(vec2(x1,y+.5)/n),b);
   v+=w*row;
   total+=w;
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
