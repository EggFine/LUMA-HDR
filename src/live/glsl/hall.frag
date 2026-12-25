#include "field.glsl"

// Perspective projection through a stack of cut metal irises. The sector
// fold mirrors neighbouring facets, with the same orientation at their edges.
float bar(float x,float w){return gauss(x/max(w,.0001));}
void main(){
  vec2 p=screenPoint();
  float drift=lens.w*.89;
  vec2 point=look.xy*.165+vec2(.046*cos(T*.37),.035*sin(T*.54));
  p-=point;
  float radius=length(p);
  float phi=atan(p.y,p.x+.000001);
  float rotation=.19*T+.82*look.x+.29*surge();
  float journey=fract(drift);
  float wall=.0;
  vec3 c=vec3(.001,.0004,.003);
  vec3 gold=vec3(1.,.36,.042), jade=vec3(.008,.81,.53),ruby=vec3(.74,.012,.165);
  for(int i=0;i<23;i++){
    float layer=float(i);
    float z=layer+1.-journey;
    float depth=layer+floor(drift);
    float size=(.97-.28*action.x-.22*pressure())*viewScale();
    float twist=.21*sin(depth*.74+T*.57)+.24*depth+.41*action.x;
    float a=phi+rotation+twist;
    float n=6.+2.*step(.5,fract(depth*.33333));
    float fold=abs(mod(a+PI/n,TAU/n)-PI/n);
    vec2 facet=vec2(cos(fold),sin(fold))*radius*z/size;
    float bend=sin(facet.y*8.+T*.75+depth);
    float r=facet.x-.91-.077*cos(depth*.72)-.032*bend;
    float aa=max(.002,z*1.15/(screen.y*size));
    float d1=abs(r);
    float d2=abs(r-.16+.37*facet.y);
    float crown=abs(r-.11+.076*abs(sin(facet.y*19.)));
    float edge=bar(d1,aa)+.45*bar(d2,aa)+.73*bar(crown,aa);
    float hot=bar(d1,.017)+.4*bar(d2,.018);
    float spark=bar(facet.y,.016)*bar(r,.042);
    float pattern=pow(.5+.5*cos(facet.y*115.+r*23.),7.);
    float ignitionWave=gauss((1./z-.81*shot.x)*14.)*ignition();
    float chain=gauss((z+cueTime()*18.-14.)*.51)*surge();
    float strength=pow(.5+.5*cos(depth*.91-T*1.6),3.)+.94*ignitionWave+chain*2.88;
    vec3 hue=mix(jade,ruby,smoothstep(-.7,.7,sin(depth*.314+T*.52)));
    vec3 light=mix(gold,hue,step(.49,fract(depth*.33333)));
    float face=smoothstep(-aa,aa,r)*(1.-smoothstep(.13,.25,r));
    float spec=bar(sin(fold*8.-depth*.71+T*.35+r*4.),.26);
    float grooves=gauss(sin(52.*r+13.*fold)*11.);
    vec3 metal=mix(hue,gold,spec)*(.002+.19*spec+.13*pattern*strength+.27*grooves*spec);
    float glint=bar(facet.y-.18-.092*sin(T+depth),.009)*bar(r-.081,.063);
    metal+=mix(vec3(.25,.65,.98),gold,pattern)*glint*(.5+3.5*strength);
    float lensGlow=bar(d1,.11)*.075+bar(d2,.07)*.036;
    float energy=(.087+strength)*(.38+.62*gauss(r*.99));
    vec3 emission=light*((edge*.88+hot*.32+spark*3.+lensGlow)*energy);
    emission+=vec3(1.,.82,.57)*bar(d1,aa*.54)*(.24+.71*strength);
    emission+=mix(gold,jade,pattern)*spark*4.2*(ignitionWave+chain);
    c+=(emission+metal*face)*exp(-layer*.041)*(1.-wall)*smoothstep(.0,.5,z)*(1.-smoothstep(16.,23.,layer));
    wall=max(wall,smoothstep(.035,.28,r)*.97);
    if(wall>.96)break;
  }
  float ridges=noise2(vec2(phi*17.,radius*33.-T*.42));
  c+=vec3(.016,.031,.066)*pow(ridges,4.)*gauss(radius*1.44);
  c+=flare(p,mix(jade,gold,.52),.67+.48*cos(T)+1.84*action.x);
  pixel=vec4(c,1.);
}
