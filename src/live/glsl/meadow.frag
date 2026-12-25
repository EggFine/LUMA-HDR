#include "field.glsl"
void main(){
  vec2 p=screenPoint();
  float horizon=.107+.026*look.y;
  vec2 q=p-vec2(0.,horizon);
  vec2 star=vec2(.235*viewScale()+look.x*.15,.053+.061*cos(T*.21));
  float mist=clouds(q*vec2(2.1,6.2)+T*vec2(.013,0.));
  float twilight=gauss((q.y-.052)*5.);
  vec3 c=vec3(.012,.003,.04)+vec3(.057,.009,.076)*mist;
  c+=mix(vec3(.42,.04,.026),vec3(.86,.23,.053),gauss((q.x-star.x)*3.))*twilight*pow(mist,1.4);
  c+=starSky(q*.56)*.16;
  vec2 d=q-star;
  float radius=length(d);
  float angle=atan(d.y,d.x+.0001);
  float shafts=sq(noise2(vec2(angle*6.4,T*.24)))*gauss(radius*2.4);
  c*=.39+.46*gauss(d.x*2.6);
  c+=vec3(.36,.096,.011)*shafts*twilight*(.33+1.51*ignition());
  float wisps=clouds(q*vec2(2.64,21.3)+vec2(T*.062,19.));
  c*=1.-.67*smoothstep(.48,.85,wisps);
  c+=vec3(1.,.51,.16)*(1.-smoothstep(.050,.051,radius))*3.9;
  c+=vec3(1.,.18,.045)*(gauss(radius*7.1)*.26+gauss(radius*19.)*.5);
  for(int i=0;i<5;i++){
    float layer=float(i);
    float x=p.x+.035*layer*look.x;
    float bank=.024*cos(x*7.+layer*3.)+.076*clouds(vec2(x*3.7,layer*4.61))-.024*layer;
    c=mix(c,vec3(.064,.006,.033)*exp(-.85*layer),1.-smoothstep(bank,bank+.003,q.y));
    c+=vec3(1.,.39,.081)*gauss((bank-q.y)*146.)*gauss(d.x*6.3)*.091*exp(-layer*.6);
  }
  c+=flare(d,vec3(1.,.48,.12),.36)*smoothstep(-.11,.05,q.y);
  c+=vec3(.21,.037,.003)*gauss(q.y*12.)*gauss(d.x*2.3);
  c*=.012+.988*smoothstep(-.23,.0,q.y);
  float dusk=smoothstep(.71,7.9,shot.x)*optics.x;
  c*=mix(vec3(1.),vec3(.068,.095,.46),dusk);
  c+=vec3(.052,.045,.29)*dusk*starSky(p*.69);
  pixel=vec4(c,1.);
}
