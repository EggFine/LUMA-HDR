#include "field.glsl"

// The source plane is a shearing disk in polar coordinates. Its far side is
// seen twice through opposite-parity gravitational lens images.
vec3 gas(vec2 q,float branch,float incline){
  float radius=length(q);
  float r=max(.12,radius);
  float a=atan(q.y,q.x+.0001);
  float orbital=(T*.62+look.x*.94)/(r*sqrt(r)+.31);
  float angle=a-orbital;
  vec2 wheel=rot(angle)*vec2(.55,1.);
  float radius0=r+.06*smoothNoise(wheel*2.+r*2.)+.015*sin(a*5.+r*9.-T*.56);
  float v=log(radius0);
  // Sample a closed orbit so there is no angle seam on the approaching arm.
  float m=noise2(vec2(v*26.+wheel.x*1.3,wheel.y*2.6-v*9.));
  float debris=noise2(vec2(v*60.-m*1.4,wheel.x*4.+m));
  float wind=noise2(vec2(v*145.+debris*.8,wheel.y*6.-T*.035));
  float l=noise2(vec2(v*360.+wind*.38,wheel.x*9.));
  float fine=noise2(vec2(v*890.+wind,wheel.y*18.));
  float w=.3*m+.22*debris+.22*wind+.16*l+.10*fine;
  float shear=exp2((w-.55)*10.);
  float inner=1.22+.14*sin(angle+T*.32)+.07*debris;
  float peak=smoothstep(inner-.46,inner+.02,r);
  float hot=peak*(.86*exp(-max(0.,r-1.25)*1.05)+.06*gauss((r-3.2)*.7));
  float spray=gauss((r-1.28)*11.)*1.24+.17*gauss((r-2.72)*15.)+.1*gauss((r-3.32)*35.);
  float wake=gauss((r-action.y*4.6)*2.)*impulse();
  float knot=pow(satur(.5+.5*cos(4.*a-3.2*orbital+v*8.-T*1.7)),14.);
  float flux=(hot+spray)*(shear+.026)*1.19*(1.+wake*4.8+knot*1.12);
  float side=q.x/r;
  float doppler=exp2(-1.3*side+.32*sin(angle*2.+.4));
  vec3 tint=mix(vec3(1.,.048,.004),vec3(1.,.35,.038),satur((3.5-r)*.37+.12*wind));
  tint=mix(tint,vec3(1.,.84,.56),satur(hot*.36+spray*.33-.19*side));
  float fade=1.-smoothstep(5.,8.4,r);
  float alignment=1.+.68*gauss(q.y*.8);
  return tint*(flux*doppler*fade*alignment*branch)*(1.05-.65*incline);
}
vec3 jets(vec2 p){
  float h=abs(p.y)-.94;
  float x=p.x-.052*sin(p.y*4.-T*1.2)*h;
  float w=.032+.108*max(0.,h);
  float shock=gauss((h-action.y*4.6)*2.3);
  float jetFront=gauss((h-2.1*cueTime())*2.);
  float strength=.025*pow(satur(sin(.91*T)),6.)+.74*action.x+impulse()*(.83+2.9*shock);
  strength+=surge()*(1.1+jetFront*2.2)+.24*ignition();
  float column=x/w;
  float plume=noise2(vec2(column*3.,h*1.3-4.2*T));
  float jets=gauss(column)*sq(.48+plume)+gauss(column*6.)*1.9+.037*gauss(column*.31);
  vec3 blue=mix(vec3(.007,.24,1.),vec3(.73,.92,1.),gauss(column*7.));
  return strength*blue*jets*smoothstep(-.02,.082,h)*exp(-max(0.,h)*.55);
}
void main(){
  vec2 raw=screenPoint();
  float tilt=.218+.056*sin(.28*T)+.34*look.x-.17*pressure()+.13*surge();
  float h=(.178+.017*sin(T*.32)+.016*look.y)*viewScale();
  h*=1.+.024*cos(action.y*9.)*impulse()+action.x*.21;
  vec2 p=rot(-tilt)*(raw-vec2(0.,.028)-.026*look.xy)/h;
  float r=max(.001,length(p));
  vec2 dir=p/r;
  float incline=.099+.038*sin(T*.4)+.094*look.y;
  incline=clamp(incline,.043,.32);
  vec2 sky=rot(.04*sin(.2*T))*p*(1.-.88/(r*r+.02))*.19-.11*look.xy+T*vec2(.006,-.004);
  vec2 loc=rot(-.47)*sky;
  float fog=clouds(loc*vec2(2.7,5.6)+vec2(9.,.2*T*.023));
  float band=gauss((loc.y-.21+.5*(fog-.5))*3.2);
  float veins=clouds(loc*vec2(4.,12.)+vec2(fog*2.,fog+T*.02));
  float density=pow(satur(fog*veins*2.05),3.)*band;
  vec3 nebula=mix(vec3(.013,.047,.094),vec3(.12,.052,.029),smoothstep(-.52,.6,loc.x));
  vec3 c=nebula*(density+.026+.1*fog*band)+starSky(sky)*(.37+band*.66);
  c+=vec3(.012,.028,.045)*pow(satur(1.2-abs(loc.y*2.-.6)),4.)*veins*veins;
  c+=vec3(.057,.011,.002)*gauss((r-1.)*2.53);
  c*=smoothstep(.99,1.025,r);
  c+=jets(p);
  if(r>.98) {
    // far disk, tangentially stretched around the shadow
    vec2 farPlane=p*(1.-1./(r*r));
    float ratio=mix(.45,1.04,smoothstep(-.12,.16,p.y));
    farPlane.y/=incline*ratio;
    vec3 disk=gas(farPlane,1.,incline);
    c+=disk*mix(.28,.98,smoothstep(-.04,.22,p.y));
    c+=vec3(1.,.54,.17)*gauss((r-1.021)*115.)*(1.65+.97*dir.y);
    c+=vec3(1.,.27,.039)*gauss((r-1.027)*23.)*.15;
    c+=vec3(1.,.54,.21)*gauss((r-1.08)*240.)*.35;
  }
  // central photon orbit and the near face of the disk
  float sweep=gauss((acos(clamp(-dir.x,-1.,1.))-shot.x*7.)*4.);
  c+=vec3(1.,.64,.26)*(gauss((r-1.)*190.)*3.2+gauss((r-1.)*32.)*(.14+5.*sweep*ignition()));
  float arc=T*.92+look.x*.84;
  vec2 point=vec2(cos(arc),sin(arc))*1.021;
  c+=flare(rot(tilt)*(p-point)*h,vec3(1.,.64,.27),.88+.58*cos(T*2.5));
  c+=vec3(.01,.31,1.)*gauss((r-1.045)*66.)*(action.x+impulse()+surge())*4.;
  float shift=incline*1.65/(.97+.29*p.x*p.x);
  vec2 nearPlane=vec2(p.x,(p.y-shift)/incline);
  if(abs(nearPlane.y)<8.6){
    vec3 nearDisk=gas(nearPlane,1.,incline);
    c+=nearDisk*(1.-smoothstep(-.54,.44,nearPlane.y));
  }
  float dust=p.y+incline*(.03+.21*abs(p.x))-.026*(noise2(p*vec2(1.2,5.)+T*.14)-.5);
  c+=vec3(1.,.41,.104)*gauss(dust*22.)*(.25+1.65*gauss(p.x*1.2));
  c+=vec3(1.,.52,.195)*gauss(dust*7.)*.032;
  c+=flare((p-vec2(-1.19,-.015))*.19,vec3(1.,.57,.24),.68+.15*sin(T*.8));
  c+=vec3(1.,.24,.043)*impulse()*gauss((length(raw-lens.xy)-action.y*.95)*180.)*.28;
  float sink=smoothstep(.78,1.02,r);
  c*=max(sink,1.-smoothstep(.20,.53,abs(p.y)));
  pixel=vec4(c,1.);
}
