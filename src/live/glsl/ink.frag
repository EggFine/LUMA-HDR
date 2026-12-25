#include "field.glsl"
#image history

// Backtrace through a continuous curl field. Transport three bands of luminous dye.
// The fourth channel retains optical thickness, used to shade ridges in the second pass.
vec2 emitter(float a) {
  vec2 path=vec2(sin(a*1.32+.73)+.48*cos(a*2.4),cos(a*1.63)+.6*sin(a*2.11));
  return path*vec2(.278*min(ASPECT,1.62),.174);
}
vec2 vortex(vec2 d,float scale) {
  return vec2(-d.y,d.x)*scale*exp(-dot(d,d)*13.);
}
float lineDistance(vec2 p,vec2 a,vec2 b){
  vec2 dir=b-a;
  return length(p-a-dir*satur(dot(p-a,dir)/(dot(dir,dir)+.00000001)));
}
void main(){
  vec2 ratio=vec2(ASPECT,1.);
  vec2 p=(coord-.5)*ratio;
  float dt=clamp(brush.z,0.,.04);
  float time=T*.71;
  vec2 v=vec2(.053*sin(p.y*12.+time),.075*cos(7.5*p.x-time));
  vec2 drift=vec2(time*.28,-time*.17);
  vec2 turbulence=vec2(smoothNoise(p*8.+drift),smoothNoise(p*8.-drift+57.))-.5;
  v+=turbulence*.23;
  vec2 local=p*27.+drift+turbulence*2.;
  v+=.084*(vec2(noise2(local),noise2(local-8.))-.5);
  v+=vec2(.073*cos(21.*p.y+time*2.),.058*sin(p.x*27.+time));
  v+=.019*vec2(sin(p.y*85.-time),sin(p.x*79.-time));
  v+=vortex(p-emitter(time),1.98)+vortex(p-emitter(time+2.8),-2.4);
  float arrival=gauss((length(p)-.55*shot.x)*12.)*ignition();
  float iris=gauss((length(p)-.65*cueTime())*11.)*surge();
  v+=vortex(p,9.*pressure());
  v+=p/(.029+length(p))*(arrival+iris)*1.48;
  vec2 delta=p-look.zw;
  float distance=length(delta);
  // A moving brush leaves a counter-rotating pair of eddies in its wake.
  vec2 across=vec2(-brush.y,brush.x);
  vec2 side=across/(.0001+length(across))*.083;
  float strength=min(1.,length(brush.xy))*brush.w;
  v+=vortex(delta,brush.w*3.6+action.x*9.);
  v+=(vortex(delta-side,-2.1)+vortex(delta+side,2.1))*strength;
  v+=brush.xy*gauss(distance*9.)*.83;
  vec2 released=p-lens.xy;
  float wave=gauss((length(released)-action.y*.61)*21.)*impulse();
  v+=released/(.008+length(released))*wave*.73;
  vec2 past=uvBuffer(clamp(coord-dt*v/ratio,vec2(.001),vec2(.999)));
  vec2 edge=min(coord,1.-coord);
  vec4 dye=TEX(history,past)*exp(-dt*(.72+.78*pressure()))*smoothstep(.0,.018,min(edge.x,edge.y));
  vec3 color=vec3(0.);
  float density=0.;
  // Filament bundles move on independent orbits, leaving folds in the flow.
  for(int j=0;j<7;j++){
    float n=float(j);
    float angle=time+n*2.428+sin(n*2.3)*.56;
    vec2 centre=emitter(angle);
    vec2 tail=emitter(angle-dt*.71);
    float radius=lineDistance(p,centre,tail);
    float jet=gauss(radius*26.)+.69*gauss(radius*56.)+2.8*gauss(radius*258.);
    jet+=1.37*gauss((radius-.037)*296.)+.51*gauss((radius-.056)*317.);
    vec3 hue=spectrum(n*.229+time*.102);
    color+=jet*(.001+hue*hue)*.28;
    density+=jet*.23;
  }
  float phase=atan(p.y,p.x+.00001);
  float r=length(p);
  float twist=4.*phase+15.*r+2.*turbulence.x+time*2.2;
  float filament=gauss((r-.33)*5.)*gauss(sin(twist)*4.7);
  float kick=gauss((T-3.17)*2.)*filament;
  color+=spectrum(phase/TAU+.2*r-.13)*kick*.55;
  float strand=pow(satur(.5+.5*sin(21.*phase+r*13.+turbulence.x*9.)),6.);
  color+=spectrum(2.*phase/TAU-time*.11)*(arrival+iris)*(.18+strand*2.);
  density+=(arrival+iris)*(.19+.62*strand);
  density+=kick*.36;
  float radius=lineDistance(p,look.zw,look.zw-brush.xy*dt);
  float trace=(gauss(radius*19.)+2.8*gauss(radius*108.))*(brush.w+action.x*.71);
  vec3 pen=spectrum(time*.33+look.x*.4);
  float striation=gauss(sin(distance*271.-time*2.2)*4.7);
  color+=trace*(pen*pen+.003);
  color+=trace*striation*(pen.brg+.05)*.62;
  color+=wave*spectrum(atan(released.y,released.x+.0001)/TAU+time*.14)*.52;
  for(int i=0;i<6;i++){
    vec4 z=hits[i];
    if(z.z<.85){
      vec2 d=p-z.xy;
      float angle=atan(d.y,d.x+.00001);
      float corona=gauss((length(d)-z.z*(.19+.052*cos(9.*angle+time)))*66.);
      color+=corona*spectrum(2.*angle/TAU+float(i)*.2)*z.w*exp(-z.z*3.);
      density+=corona*.18;
    }
  }
  density+=trace*.25;
  vec4 fresh=vec4(color,density);
  dye+=fresh*dt*6.3;
  // Limit the feedback term without clipping instantaneous glints.
  dye=dye/(1.+.28*dt*dye);
  pixel=vec4(dye);
}
