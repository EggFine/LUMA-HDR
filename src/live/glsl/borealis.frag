#include "field.glsl"

float ridge(float x,float layer){
  float y=.032+.012*layer;
  vec2 p=vec2(x+layer*3.4,layer);
  float amp=.201;
  for(int i=0;i<9;i++){
    y+=amp*(abs(noise2(p*2.4)-.51)-.12);
    p=p*2.17+17.1;amp*=.53;
  }
  return y+abs(x)*.04;
}
vec3 aurora(vec2 p){
  vec3 lum=vec3(0.);
  vec2 ray=p;
  float jitter=hash23(gl_FragCoord.xy).x;
  float phase=T*.116+look.x*.32;
  // Integrate emission along the tilted curtains. Thin rays follow the folded field.
  for(int i=0;i<32;i++){
    float z=(float(i)+.55*jitter)/32.;
    float x=ray.x*(1.38-z*.68)+.085*sin(phase)+z*.17;
    float u=x*3.7+phase*.73+smoothNoise(vec2(x*3.4-z,phase*.67))*.85;
    float shape=sin(u+phase*.71)*.088+sin(2.57*u-phase*1.1)*.055+sin(3.75*u-z*3.)*.021;
    float height=.29+.44*z+shape+.1*x+.028*cos(u*1.6+phase)+.12*gauss((x-look.z*1.44)*5.)*action.x;
    float y=ray.y-height;
    float breeze=.033*sin(x*9.+2.1*T)+.014*cos(13.*x-1.1*T);
    y-=breeze*surge();
    float ripple=smoothNoise(vec2(18.*x-2.*z,phase));
    float curtain=gauss((y+.005*ripple)*104.)+.12*gauss(y*25.);
    float lines=noise2(vec2(x*215.-z*7.+phase*4.,u*1.6));
    float f=pow(satur(.11+.78*ripple+.61*lines),3.);
    float foot=gauss((z-.11)*5.2);
    vec3 tone=mix(vec3(.007,1.,.28),vec3(.006,.154,1.),smoothstep(.11,.55,z));
    tone=mix(tone,vec3(.58,.026,1.),smoothstep(.37,.76,z));
    tone+=vec3(.67,.17,.19)*gauss((z-.045)*18.);
    float sweep=gauss((ray.x+.26-.99*shot.x+z*.73)*8.)*ignition();
    float curl=gauss((ray.x+.67-.84*cueTime()+.4*sin(z*3.))*6.)*surge();
    lum+=tone*f*curtain*(.061+foot*.48)*(1.-smoothstep(.54,1.,z))*(.78+1.89*sweep+3.66*curl);
    lum+=mix(vec3(.07,.74,1.),vec3(.49,.04,1.),z)*curl*gauss(y*19.)*lines*.31;
    lum+=vec3(.32,.024,.56)*gauss((y-.138+shape*.44)*93.)*lines*gauss((z-.13)*7.)*.53;
  }
  return lum;
}
vec3 meteor(vec2 p,vec2 destination,float age,float power) {
  vec2 axis=vec2(.86,-.51);
  vec2 delta=p-destination-axis*(age-.58)*.97;
  float u=dot(delta,axis),v=dot(delta,vec2(.51,.86));
  float trail=gauss(v*1200.)*gauss(u*5.9)*(1.-smoothstep(-.02,0.,u));
  float fade=smoothstep(.01,.16,age)*(1.-smoothstep(.42,1.,age));
  return power*fade*(vec3(.26,.8,1.)*trail*2.4+flare(delta,vec3(.52,.85,1.),.98));
}
void main(){
  vec2 raw=screenPoint();
  float horizon=-.171+.045*look.y;
  float y=raw.y-horizon;
  vec2 p=vec2(raw.x,abs(y)) + vec2(.103*look.x+.024*sin(T*.19),0.);
  float ripples=0.;
  if(y<0.){
    vec2 q=vec2(raw.x,.6)/(.05-y);
    vec2 wave=vec2(q.x*1.5,q.y*21.+T*.85);
    ripples=noise2(wave)*.6+noise2(wave*2.3-vec2(-T,T*.77))*.4-.5;
    float rings=0.;
    for(int j=0;j<6;j++){
      vec4 hit=hits[j];
      float d=length((raw-vec2(hit.x,min(hit.y,horizon-.11)))*vec2(1.,2.2));
      rings+=cos((d-hit.z*.65)*132.)*gauss((d-hit.z*.65)*16.)*exp(-hit.z*1.45)*hit.w;
    }
    p.y+=(-y)*(.33*ripples+.26*rings);
    p.x+=.017*ripples+.026*rings;
  }
  vec2 sky=p*vec2(1.,1.09);
  vec3 lum=aurora(sky+vec2(.13*action.x*look.x,.1*action.x));
  float yFade=1.-smoothstep(.02,.75,p.y);
  vec3 c=vec3(.0005,.001,.008)+vec3(.003,.019,.046)*yFade*yFade;
  float neb=clouds(sky*vec2(3.,5.)+vec2(T*.008,19.));
  c+=vec3(.009,.015,.032)*neb*neb;
  c+=starSky(sky+vec2(.003*T,0.))*(y<0.?.15:.75);
  c+=meteor(sky,vec2(.08,.38),shot.x-.18,1.63*optics.x);
  for(int j=0;j<5;j++){
    float f=float(j);
    c+=meteor(sky,vec2(.49*sin(f*2.+1.),.29+.32*h11(f+3.)),cueTime()-.15*f,optics.x*(.54+h11(f+5.)));
  }
  c+=meteor(sky,vec2(.31*viewScale(),.39),mod(T+.2,4.9),.84);
  for(int i=0;i<6;i++){
    vec4 hit=hits[i];
    if(hit.z<1.) c+=meteor(sky,vec2(hit.x,max(.25,hit.y-horizon)),hit.z,hit.w);
  }
  c+=lum*(.62+.68*action.x+.12*sin(T*.84));
  c+=vec3(.002,.036,.037)*gauss((p.y-.22)*6.)*sq(neb);
  vec2 m=p-vec2(-.29*viewScale(),.183);
  float radius=length(m);
  float crescent=smoothstep(.032,.033,length(m+vec2(-.013,-.007)));
  c+=vec3(.53,.81,1.)*((1.-smoothstep(.030,.031,radius))*(4.2*crescent+.018)+.07*gauss(radius*13.));
  c+=flare(m+vec2(.026,0.),vec3(.45,.77,1.),.18);
  for(int i=2;i>=0;i--){
    float layer=float(i);
    float edge=ridge(p.x+layer*.03,layer)*(.82+layer*.19);
    float mask=smoothstep(-.001,.001,edge-p.y);
    float side=tanh((smoothNoise(vec2(p.x*8.,2.5+layer))-.5)*5.);
    float crag=clouds(p*vec2(68.,22.)+vec2(p.y*side*27.,layer*3.));
    crag+=.22*(noise2(p*vec2(285.,174.))-.5);
    float snow=smoothstep(.031,.114,p.y+.087*(crag-.54))*smoothstep(.37,.65,crag);
    vec3 ridgeCol=vec3(.001,.0031,.007)+vec3(.003,.011,.02)*layer;
    ridgeCol+=vec3(.057,.144,.247)*snow*(.28+layer*.33)*(1.+.86*surge());
    ridgeCol+=vec3(.062,.113,.174)*gauss((edge-p.y)*480.)*sq(crag);
    c=mix(c,ridgeCol,mask);
  }
  if(y<0.)c*=.54+1.38*ripples;
  pixel=vec4(max(c,vec3(0.)),1.);
}
