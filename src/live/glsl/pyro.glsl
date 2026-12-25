// Ten autonomous mortar shells plus a six-event buffer for audience-launched shells.
// z is the burst age and w controls the initial energy.
vec4 shell(int id){
  if(id>=10)return hits[id-10];
  float n=float(id);
  // A symmetric fan climbs from the skyline, breaking from the centre
  // outward. Keep the six touch-controlled shells independent.
  float fan=cueTime()+.07-.18*abs(n-3.);
  if(id<7&&fan>-.74&&fan<2.65&&optics.x>.01){
    float x=n-3.;
    return vec4(.117*x*viewScale(),.24-.024*x*x,fan,1.47-.21*abs(x));
  }
  float clock=T+n*.46+.12*sin(n*23.7);
  vec3 rnd=hash3(n*109.+floor(clock/4.6)*5.63+43.);
  vec2 centre=vec2((rnd.x-.5)*ASPECT*.88,(rnd.y-.45)*.42+.10);
  return vec4(centre,mod(clock,4.6)-.74,.83+rnd.z*.72);
}
vec3 fuel(int id,float age){
  float t=float(id);
  float a=h11(t*41.+floor((T-age)*.7+.5)*.28+10.);
  if(id%5==0 || (id>=10 && shell(id).w>1.68))return vec3(1.,.47,.064);
  vec3 c=mix(vec3(1.,.28,.018),spectrum(a),.94);
  if(a>.76)c=vec3(1.,.48,.064);
  if(a<.18)c=vec3(1.,.05,.125);
  return c;
}
