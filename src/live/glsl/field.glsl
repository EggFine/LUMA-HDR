#include "frame.glsl"
#image entropy
layout(location=0) in vec2 coord;
layout(location=0) out vec4 pixel;
float noise2(vec2 p){return TEX(entropy,(p+.5)/256.).r;}
float smoothNoise(vec2 p){
  vec2 u=fract(p);
  return noise2(floor(p)+u*u*(3.-2.*u));
}
float clouds(vec2 p) {
  float n=0.,f=.56;
  for(int j=0;j<6;j++){
    n+=smoothNoise(p)*f; f*=.49;
    p=mat2(1.63,1.26,-1.26,1.63)*p+32.;
  }
  return n;
}
vec2 screenPoint(){
  vec2 p=(coord-.5)*vec2(ASPECT,1.);
  vec2 d=p-lens.xy;
  float r=length(d);
  float wave=impulse()*gauss((r-action.y*.95)*13.);
  p-=d/(r+.015)*wave*.057;
  p+=(p-look.zw)*action.x*.045/(.06+length(p-look.zw));
  return rot(lens.z*lens.z*.40)*p*(1.-lens.z*.67);
}
vec3 stars(vec2 p,float scale,float brightness){
  vec2 cell=floor(p*scale),d=fract(p*scale)-.5;
  vec3 h=hash23(cell);
  d-=(h.xy-.5)*.76;
  float r=length(d);
  float w=max(.013,scale/screen.y*.53)+.022*pow(h.z,13.);
  vec3 temp=mix(vec3(.34,.58,1.),vec3(1.,.65,.38),h.x);
  return temp*brightness*(gauss(r/w)+.024*gauss(r/(w*5.)))*pow(h.z,8.)*(.78+.22*sin(h.x*77.+T*2.));
}
vec3 starSky(vec2 p) {
  return stars(p,41.,1.4)+stars(p,115.,.32)+stars(p,254.,.12);
}
vec3 flare(vec2 p,vec3 col,float power) {
  float d=length(p);
  float glow=.002/(d+.001)+.065*gauss(d*24.)+1.7*gauss(d*278.);
  float streak=gauss(p.y*730.)*gauss(p.x*5.)+.32*gauss(p.y*180.)*gauss(p.x*3.);
  return col*power*(glow+streak*.19);
}
