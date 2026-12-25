#include "field.glsl"

float shape(vec3 p) {
  float theta=atan(p.z,p.x+.00001);
  vec2 q=vec2(length(p.xz)-.79,p.y);
  float s=T*.38+look.x*2.6;
  float a=theta*3.+s;
  q.x-=.106*cos(a+s);
  q.y+=.17*sin(2.*theta+s);
  q=rot(a*.5+s*.4)*q;
  float wobble=.32+.078*cos(3.*theta+T*.57)-.16*action.x-.093*surge();
  vec2 w=vec2(abs(q.x)-wobble,q.y);
  float wave=.014*sin(12.*theta+T)*cos(2.*a)+.042*impulse()*sin(6.*theta-8.*action.y);
  return length(w)-(.208+.038*cos(a+theta)+wave+.06*action.x);
}
vec3 normalAt(vec3 p) {
  vec2 e=vec2(.0015,0.);
  return normalize(vec3(shape(p+e.xyy)-shape(p-e.xyy),shape(p+e.yxy)-shape(p-e.yxy),shape(p+e.yyx)-shape(p-e.yyx)));
}
vec3 studio(vec3 d){
  vec3 glow=vec3(.003,.006,.018);
  float strip=gauss((d.x-.39+.48*d.y)*34.)+.41*gauss((d.x-.26+.48*d.y)*44.);
  glow+=vec3(1.,.76,.53)*(strip*2.7+.21*gauss((d.x-.39+.48*d.y)*7.))*satur(d.z+.22);
  glow+=vec3(.15,.71,1.)*(gauss((d.y-.19)*17.)+.16*gauss((d.y-.1)*5.))*smoothstep(-.42,.53,-d.x);
  glow+=vec3(1.,.16,.35)*gauss((d.x+d.y-.03)*10.)*smoothstep(-.14,.51,-d.z);
  float stripe=gauss((d.z+.42)*67.)*smoothstep(-.45,.12,d.x);
  float skylight=gauss((d.y-.83)*54.)*(.19+.81*sq(cos(d.x*13.)));
  glow+=vec3(.89,.94,1.)*(stripe+skylight)*3.4;
  return glow;
}
void main() {
  vec2 p=(screenPoint()-vec2(0.,.024))/min(1.,ASPECT*1.06);
  vec3 eye=vec3(0.,0.,3.8);
  vec3 ray=normalize(vec3(p*3.4,-3.55));
  mat2 pitch=rot(1.02+.33*sin(T*.4)+look.y*1.36);
  mat2 spin=rot(T*.337+look.x*2.3);
  mat2 bank=rot(.29*sin(T*.3)+look.x*.39-.38*pressure()+.34*surge());
  ray.xy=bank*ray.xy;
  eye.yz=pitch*eye.yz;ray.yz=pitch*ray.yz;
  eye.xz=spin*eye.xz;ray.xz=spin*ray.xz;
  vec3 c=vec3(.006,.002,.014)*gauss(length(p)*2.5);
  float rays=clouds(rot(.35*T*.07)*p*3.);
  c+=vec3(.013,.004,.021)*rays*gauss((p.y-.29)*4.);
  c+=stars(p*.47,82.,.067);
  // Pools of refracted light trace the rotating glass onto the floor.
  vec2 pool=vec2(p.x,(p.y+.373)*7.6);
  float caustic=length(pool*vec2(1.,.92))+.045*sin(24.*pool.x+2.*T);
  c+=spectrum(.77*T*.1+p.x*.74)*gauss(caustic*2.97)*gauss(sin(caustic*21.+T*.5)*2.7)*(.12+.31*surge());
  if(length(p)<.6){
    float t=2.23, nearest=.9;
    bool hit=false;
    for(int i=0;i<86;i++){
      float d=shape(eye+t*ray);
      nearest=min(nearest,d);
      if(d<.0014){hit=true;break;}
      t+=d*.53;
      if(t>5.65)break;
    }
    c+=vec3(.09,.013,.12)*gauss(nearest*36.);
    if(hit){
      vec3 q=eye+t*ray;
      vec3 n=normalAt(q);
      float ndv=max(.0,dot(n,-ray));
      float fresnel=pow(1.-ndv,3.);
      vec3 refl=reflect(ray,n);
      vec3 refr=refract(ray,n,.69);
      float iridescence=.53*ndv+.23*sin(q.y*5.+T*.6)+.14*cos(q.x*5.)+.08*T;
      vec3 hue=spectrum(iridescence+.29);
      vec3 rim=spectrum(iridescence+.51);
      vec3 g=studio(refl)*(.18+.98*hue)+studio(refr)*(.37+.94*rim);
      float vein=sin(9.*iridescence+8.*q.x+13.*q.y);
      float layers=pow(satur(1.-abs(vein)),26.);
      float sparkle=pow(satur(dot(normalize(vec3(-.66,.65,.23)),refl)),89.);
      float keyLight=gauss((p.x+p.y*.63+.36-.83*shot.x)*17.)*ignition();
      float scan=gauss((p.x-p.y*.53+.36-.84*cueTime())*11.)*surge();
      vec3 fire=mix(spectrum(iridescence+.13),vec3(1.),.35);
      c=hue*hue*(.041+.21*sq(1.-ndv))+.003*rim;
      c+=g*(.33+1.6*fresnel)+vec3(.9,.61,.21)*sparkle*5.;
      c+=fire*(keyLight+scan)*(g+rim*.19)*6.;
      c+=rim*(.009+layers*.31)+vec3(1.,.93,.75)*pow(1.-ndv,7.)*1.6;
      // Follow a refracted path through the glass to its exit interface.
      vec3 inside=q+refr*.008;
      for(int j=0;j<29;j++){
        float d=-shape(inside);
        if(d<.0005)break;
        inside+=refr*d*.51;
      }
      vec3 exitN=normalAt(inside);
      vec3 bounced=reflect(refr,exitN);
      vec3 raysR=refract(refr,-exitN,1.415);
      vec3 raysG=refract(refr,-exitN,1.449);
      vec3 raysB=refract(refr,-exitN,1.496);
      vec3 split=vec3(studio(raysR).r,studio(raysG).g,studio(raysB).b);
      float focus=pow(1.-abs(dot(exitN,refr)),3.);
      vec3 absorb=exp(-length(q-inside)*(1.6-1.41*hue));
      c+=(studio(bounced)*(.32+.49*hue)+split*.69)*absorb;
      c+=spectrum(focus*.52+iridescence+.89)*focus*1.24;
      c*=.68+.29*cos(q.y*2.);
      float phase=cos(32.*length(inside-q)+3.1*T);
      c+=hue*gauss(phase*15.)*pow(1.-ndv,2.)*1.52;
    }
  }
  pixel=vec4(c,1.);
}
