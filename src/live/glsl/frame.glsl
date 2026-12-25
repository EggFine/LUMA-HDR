uniform Frame {
  vec4 screen;   // render target width, height, animation clock, local scene clock
  vec4 look;     // orbit XY, cursor XY in aspect-correct world coordinates
  vec4 action;   // charging, last release age, release strength, scene index
  vec4 grade;    // exposure, diffusion, linear output ceiling, P3
  vec4 lens;     // shock centre XY, transition envelope, optical travel
  vec4 hits[6];  // each wave has its own origin, age and initial impulse
  vec4 brush;    // velocity XY, timestep, pressure afterglow
  vec4 cut;      // transition progress, source and destination ids, reduced motion
  vec4 shot;     // signed seconds from light cue, close, reveal front, flare
  vec4 optics;   // intensity, scene exposure trim, aperture, exit ease
};
#define PI 3.14159265359
#define TAU 6.28318530718
#define T screen.z
#define ASPECT (screen.x / screen.y)
float satur(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float gauss(float a){return exp2(-a*a);}
mat2 rot(float a){float s=sin(a), c=cos(a);return mat2(c,s,-s,c);}
float h11(float a){
  a=fract(a*.1031);
  a*=a+33.33; a*=a+a;
  return fract(a);
}
vec3 hash3(float v){
  vec3 p=fract(vec3(v)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}
vec3 hash23(vec2 v){
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}
float impulse(){return action.z*exp(-action.y*1.55);}
float ignition(){return shot.w;}
// Slower second movement. A short lull, then a single release.
float cueTime(){return mod(max(shot.x,.0),14.5)-(6.6+1.44*sin(action.w*2.27));}
float pressure(){
  float t=cueTime();
  return optics.x*smoothstep(-2.,-.22,t)*(1.-smoothstep(-.17,.23,t));
}
float surge(){
  float t=cueTime();
  return optics.x*smoothstep(-.12,.23,t)*exp(-max(0.,t-.23)*.86);
}
float viewScale(){return min(1.,.32+.77*ASPECT);}
vec3 spectrum(float h){
  vec3 c=.5+.5*cos(TAU*(h+vec3(0.,.67,.33)));
  return c*c;
}
vec2 uvBuffer(vec2 p) {
#ifdef GPU
  return vec2(p.x,1.-p.y);
#else
  return p;
#endif
}
