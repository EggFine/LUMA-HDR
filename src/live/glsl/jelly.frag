#include "field.glsl"

// View-dependent transmission through a deforming bell. The trailing arms
// sample the same bell stroke at increasing time delays down their length.
vec3 medusa(vec2 point, float age, float seed, vec3 base,float glow){
  float t=age*1.82+seed;
  float beat=sin(t-.53*cos(t)+.59*surge());
  float squeeze=1.-.14*beat;
  vec2 p=point;
  p.y+=.16*beat;
  if(abs(p.x)>1.94 || p.y>1.51 || p.y< -3.52)return vec3(0.);
  float veil=0.;
  float l=-p.y;
  vec3 c=vec3(0.);
  vec3 pearl=mix(base,vec3(.67,.85,1.),.61);
  if(p.y<.072){
    float bottom=max(.0,l);
    float x=p.x-.22*sin(bottom*1.87-t*.37+seed)*bottom*.74;
    for(int i=0;i<23;i++){
      float a=float(i);
      vec3 k=hash3(a+seed*86.);
      float spread=(k.x-.5)*1.64;
      float wave=sin(t-.071*a-3.75*bottom);
      float reach=1.57+1.75*k.z+.083*sin(t+a);
      float alpha=(1.-smoothstep(reach*.64,reach,l))*smoothstep(-.068,.19,l);
      float strand=spread*(1.-.16*wave)+(.14+.13*k.y)*sin(bottom*3.-1.41*t+a)*bottom*.58;
      strand+=.029*cos(bottom*7.4-t*1.3+a);
      float dist=abs(x-strand);
      float w=.005+.006*sq(k.y)+.005*bottom;
      float lit=.25+.75*sq(sin(13.*bottom-1.7*t+a));
      veil+=(gauss(dist/w)+.11*gauss(dist/.045))*alpha*lit*(.12+.49*k.y);
    }
    // The light pulse travels down the arms with a delay after the bell.
    float ripple=gauss((bottom-2.74*cueTime())*3.8)*surge()+gauss((bottom-2.2*shot.x)*4.)*ignition();
    c+=base*veil*(.58+ripple*4.);
    c+=vec3(.91,.14,.72)*veil*ripple;
    for(int i=0;i<5;i++){
      float n=float(i);
      float b=t-2.8*bottom+n*1.8;
      float arm=x+.29*sin(b)-.15*sin(2.*b-.75)+.1*(n-2.);
      float width=(.132+.043*cos(14.*b))*(1.-smoothstep(.4,2.56,bottom));
      float r=abs(arm)/(.001+width);
      float frill=abs(sin(49.*bottom+6.*r+3.*b));
      float lace=gauss((r-.78)*5.)*frill+gauss((r-.4)*2.)*.28;
      vec3 accent=mix(base,vec3(.85,.17,.76),.5+.48*sin(b));
      c+=accent*(lace*.37+.017*gauss(r))*(1.-smoothstep(1.5,2.5,l))*smoothstep(-.07,.26,l)*(1.+ripple*3.);
    }
  }
  vec2 q=vec2(p.x/squeeze,p.y/(.71+.115*beat));
  q.y+=.026*sin(14.*q.x+t)+.013*cos(33.*q.x-2.*t);
  float r=length(q);
  float phi=atan(q.x,q.y+.00001);
  float opening=q.y+.13+.074*cos(phi*12.+.33*t);
  float z=sqrt(max(.00001,1.-r*r));
  float longitude=atan(q.x,z)+.045*cos(phi*5.+t);
  float rib=gauss(sin(longitude*15.+.33*sin(q.y*8.+t))*5.);
  float filigree=gauss(sin(54.*longitude+4.*q.y+t*.48)*5.);
  float fresnel=pow(1.-min(1.,z),2.);
  float cap=(1.-smoothstep(.99,1.014,r))*smoothstep(-.041,.036,opening);
  float veins=noise2(vec2(phi*26.,r*45.+t))*.55+.45;
  float pump=gauss((r-fract(t*.24)*1.7)*7.);
  float beatLight=gauss((r-2.*shot.x)*7.)*ignition()+gauss((r-cueTime()*1.8)*5.)*surge();
  vec3 glass=base*(.019+.31*fresnel+.31*rib+.28*filigree+.36*pump*veins);
  glass+=vec3(.19,1.,.88)*(filigree+.34+rib)*beatLight*2.7;
  glass+=pearl*gauss((r-.946)*38.)*.55;
  glass+=vec3(.48,.79,1.)*pow(satur(dot(vec3(q,z),vec3(-.51,.62,.595))),86.)*2.25;
  float skirt=length(vec2(q.x,q.y*3.76));
  float hem=gauss((skirt-.965)*23.)*(.58+.57*rib);
  float curls=gauss(opening*11.)*(.35+.61*sin(48.*q.x+t));
  float heart=gauss((r-.27-.11*cos(phi*4.+.46*t))*11.);
  c+=cap*glass;
  float pores=pow(noise2(vec2(longitude*88.,r*82.)),9.)*gauss((r-.8)*5.);
  c+=pearl*(hem+cap*(.71*heart+.014+abs(curls)*.58+pores*.97));
  c+=base*cap*.36*gauss((r-.76-.11*cos(7.*phi+t*.55))*61.);
  c+=base*(.047*gauss(r)+.65*gauss((r-1.)*100.)*step(.0,opening));
  return c*(.46+glow+.22*beat);
}
void main(){
  vec2 p=screenPoint();
  vec2 st=vec2(p.x+.08*look.x,p.y);
  float shaft=(st.x+.31)/(1.24-st.y);
  float caustics=clouds(vec2(shaft*8.4+T*.08,.26*T));
  float sun=gauss((shaft-.16)*3.1);
  float water=pow(satur(.54+p.y),3.);
  vec3 c=vec3(.0001,.0005,.003)+vec3(.0,.052,.12)*water;
  c+=vec3(.003,.21,.47)*sun*sq(caustics)*(water+.096);
  float beams=pow(noise2(vec2(shaft*135.,T*.34)),3.);
  c+=vec3(.014,.35,.57)*sun*water*beams*(.68+surge());
  c*=.31+.69*gauss((p.x+.11)*2.9);
  float size=.212*viewScale();
  for(int i=0;i<8;i++){
    float m=float(i);
    vec3 h=hash3(m+371.);
    vec2 position=vec2((h.x-.5)*ASPECT*1.14+.039*sin(T*.3+m),fract(h.y+T*.026)*1.45-.64);
    vec2 q=rot(.39*sin(m+T*.38))*(p-position+.046*look.xy);
    float fade=(1.-smoothstep(.42,.67,abs(position.y)))*(.03+.18*h.y);
    c+=medusa(q/(size*(.151+.34*h.z)),T*.82,1.4*m,vec3(.02,.36,.94),.36)*fade;
  }
  vec2 focus=vec2(.054*sin(.44*T),.129+.056*cos(.57*T))+.101*look.xy;
  focus=mix(focus,look.zw,.15*brush.w+.39*action.x);
  focus=clamp(focus,vec2(-ASPECT*.24,-.075),vec2(ASPECT*.24,.277));
  vec2 q=rot(.23+.21*sin(T*.65)+look.x*.55)*(p-focus)/size;
  vec3 hue=mix(vec3(.002,.46,1.),vec3(.25,.021,1.),.42+.42*cos(T*.47));
  c+=medusa(q,T,3.,hue,.93+action.x)*1.02;
  for(int i=0;i<6;i++){
    vec4 hit=hits[i];
    float r=length(p-hit.xy);
    vec3 glow=mix(vec3(.17,.79,1.),vec3(.35,.18,1.),.5+.5*sin(float(i)));
    c+=glow*(.18*gauss((r-.33*hit.z)*42.)+.65*gauss(r*12.))*hit.w*exp(-2.4*hit.z);
  }
  pixel=vec4(c,1.);
}
