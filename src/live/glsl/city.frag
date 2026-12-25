#include "field.glsl"

// Intersection with staggered blocks facing a central boulevard. Reflect the
// visibility ray below the pavement to project the same lit windows in puddles.
vec3 towers(vec2 p,float eye,float travel) {
  float zstep=3.6;
  float row=floor(travel/zstep);
  float z0=-(travel-zstep*row);
  float t=180.;
  vec3 panel=vec3(0.);
  float height=0.,face=0.,tower=0.;
  float side=p.x<0.?-1.:1.;
  float dx=abs(p.x)+.0001;
  for(int j=0;j<23;j++){
    float n=float(j);
    float seed=row+n+41.8*side;
    vec3 rnd=hash3(seed);
    float z=z0+n*zstep;
    float width=3.4+2.7*rnd.y;
    float h=2.7+sq(rnd.x)*14.+rnd.z*2.6;
    float inter=max((width-side*eye)/dx,z);
    if(inter<z+zstep-.24&&inter<t&&p.y*inter<h){
      t=inter;
      float dist=side*eye+t*dx-width;
      face=step(.0001,dist);
      tower=seed;
      panel=vec3(mix(t-z,dist,face),p.y*t,rnd.z);
      height=h;
      break;
    }
  }
  vec3 c=mix(vec3(.095,.003,.072),vec3(.002,.0001,.009),smoothstep(.0,.54,p.y));
  vec2 sun=p-vec2(.0,.121);
  float r=length(sun);
  float line=1.-smoothstep(.37,.43,abs(fract(sun.y*58.)-.5));
  float solar=1.-smoothstep(.139,.141,r);
  float atmosphere=clouds(p*vec2(4.,26.)+T*vec2(.029,0.));
  c+=vec3(.46,.008,.082)*gauss(r*4.)*sq(.44+atmosphere);
  c+=mix(vec3(1.,.026,.11),vec3(1.,.52,.09),satur(4.*p.y))*solar*(mix(line,1.,smoothstep(.08,.16,p.y))*2.46+.025);
  c+=stars(p,137.,.12);
  float skyline=.03+.046*h11(floor(p.x*230.));
  if(p.y<skyline)c=mix(c,vec3(.038,.002,.046),.86);
  if(t<179.){
    float x=panel.x,y=panel.y,b=panel.z;
    vec2 windows=panel.xy*vec2(3.24,2.8);
    vec2 id=floor(windows);
    vec2 uv=abs(fract(windows)-.5);
    vec3 signs=mix(vec3(.003,.42,1.),vec3(1.,.003,.26),smoothstep(.33,.53,b));
    if(b>.83)signs=vec3(1.,.19,.003);
    if(b<.2)signs=vec3(.011,1.,.81);
    float glass=noise2(id+vec2(tower*8.,37.));
    float mask=step(uv.x,.406)*step(uv.y,.326);
    float facade=gauss((y-3.3-2.7*sin(.68*T+tower))*.32);
    float trim=gauss(x*30.)+.38*gauss((height-y)*23.);
    float billboard=(1.-smoothstep(.24,.27,abs(x-.79)))*step(1.,y)*step(y,5.+4.*b);
    float cells=step(.37,noise2(floor(panel.xy*vec2(13.,11.))+tower));
    float strips=gauss(sin(y*.85+1.3*b)*28.)+.62*gauss((x-2.7)*14.);
    vec3 surface=vec3(.002,.001,.009)+signs*.003;
    float blinds=.56+.44*step(.27,fract(y*13.));
    surface+=mix(signs,vec3(.5,.7,1.),glass*.5)*mask*pow(glass,5.)*(.71+facade*.75)*blinds;
    float wake=gauss((log(t+.1)*.54+shot.x*2.7-2.27)*4.4)*ignition();
    float pass=gauss((t-29.+cueTime()*18.)*.24)*surge();
    surface+=signs*(trim*3.1+billboard*(.068+cells*1.54)+strips*.62);
    surface*=.77+2.88*wake+3.33*pass;
    surface+=vec3(.92,.58,.32)*gauss((x-.35)*71.)*step(.88,glass)*5.;
    surface*=1.0-.14*face;
    surface+=signs*gauss((height-y)*7.)*gauss(x*6.)*6.;
    float fog=1.-exp(-t*.032);
    c=mix(surface,vec3(.052,.002,.096)*(.11+.88*gauss(p.y*4.)),fog);
  }
  return c;
}
void main(){
  float speed=lens.w*7.6;
  vec2 raw=rot(-.055*look.x+.012*sin(T*1.48))*screenPoint();
  float horizon=-.061+.085*look.y-.015*surge();
  vec2 p=raw-vec2(.046*look.x,horizon);
  float eye=look.x*1.87+.36*sin(T*.69);
  vec2 ray=vec2(p.x,abs(p.y))*(1.14+.32*action.x+.19*surge());
  float d=1./max(ray.y,.004);
  float road=ray.x*d+eye;
  float rain=0.;
  if(p.y<0.){
    vec2 st=vec2(road*21.,(d+speed)*6.);
    rain=(noise2(st)*.55+noise2(st*3.7)*.45-.5);
    float rip=clouds(vec2(road*10.,d+speed))-.5;
    ray.x+=rain*.014+ray.x*rip*.033;
    ray.y*=.96+rain*.44+rip*.53;
  }
  vec3 c=towers(ray,eye,speed);
  if(p.y<0.){
    float x=abs(road),z=d+speed;
    float lane=abs(x-1.05);
    float echo=gauss((x-2.71)*3.);
    vec3 color=road>0.?vec3(1.,.006,.22):vec3(.001,.61,1.);
    float wet=smoothNoise(vec2(road*3.4,(d+speed)*.38));
    vec3 street=c*(.094+rain*.29)*(.4+wet)+color*.012*echo;
    street+=vec3(.34,.66,.8)*(1.-smoothstep(.02,.044,lane))*step(.56,fract(z*.19));
    street+=color*(gauss((x-2.72)*17.)*4.1+gauss((x-2.48)*32.)*1.75);
    street+=vec3(.84,.06,.012)*gauss((x-2.13)*22.)*gauss(sin(z*.22)*3.);
    street+=vec3(.004,.003,.022);
    c=mix(street,c*(.37+rain*.28),smoothstep(2.89,3.15,x));
    float curb=1.-smoothstep(.17,.2,abs(x-3.24));
    c=mix(c,vec3(.004,.002,.015)+color*.12*step(.42,fract(z*.41)),curb);
  }
  // Light barriers and parallel flows of traffic carry motion right to
  // the edges of the lens, particularly when the viewer leans into a turn.
  float side=p.x<0.?-1.:1.;
  vec3 trace=side>0.?vec3(1.,.008,.049):vec3(.014,.68,1.);
  float lane=(2.98-side*eye)/max(abs(p.x),.002);
  float distance=lane+speed*(side>0.?1.38:.64);
  float tail=smoothstep(.18,.95,fract(distance*.124))*smoothstep(.03,.22,abs(p.x));
  float rail=p.y*lane;
  float marker=gauss((rail+.42)*31.)+.5*gauss((rail+.51)*44.);
  float streak=gauss((rail+.32)*39.)+.46*gauss((rail+.19)*16.);
  c+=trace*(marker*(.12+1.35*step(.51,fract(distance*.64)))+streak*tail*(3.+action.x*6.+surge()*9.));
  // Travelling pair of headlamps and their broken specular images.
  float zcar=mod(47.-speed*.62+14.*side,47.)+.53;
  float magnify=1./(zcar*1.14);
  vec2 beam=vec2(abs(p.x-(1.86*side-eye)*magnify)-.32*magnify,p.y+.31*magnify);
  float drive=smoothstep(.04,.27,magnify);
  vec3 beamColor=side<0.?vec3(.29,.78,1.):vec3(1.,.032,.003);
  c+=beamColor*gauss(beam.x*7.9/magnify)*gauss(beam.y*24./magnify)*drive*8.;
  c+=beamColor*gauss(beam.x*5./magnify)*gauss((beam.y+1.7*magnify)*1.86/magnify)*drive*sq(.46+rain);
  // Passing paired lamp gantries and their narrow point-spread streaks.
  for(int i=0;i<7;i++){
    float z=mod(float(i)*6.7-speed,46.9)+.48;
    float k=1./(z*(1.14+.32*action.x));
    float sx=sign(p.x);
    vec2 lamp=p-vec2((sx*2.77-eye)*k,2.7*k);
    float a=gauss((abs(lamp.x)-.094*k)*5.7/k);
    c+=vec3(.22,.6,1.)*a*gauss(lamp.y*38./k)*3.8;
    c+=flare(lamp,vec3(.022,.38,1.),.38*min(1.,6.*k));
    float u=abs((p.x+eye*k)/k);
    float outside=1.-smoothstep(3.02,3.2,u);
    c+=vec3(.6,.045,.51)*gauss((p.y-3.31*k)*67./k)*outside;
  }
  c+=flare(p,vec3(.94,.054,.25),.39+1.65*action.x+surge()*1.6);
  pixel=vec4(max(c,vec3(0.)),1.);
}
