#include "frame.glsl"
#include "pyro.glsl"
layout(location=0) out vec2 uvLocal;
layout(location=1) out vec4 tint;

void main(){
  int i=int(gl_InstanceIndex);
  float id=float(i);
  vec3 rnd=hash3(id+7.5), key=hash3(id+592.7);
  float px=1./screen.y;
  float size=max(.82*px,.00045+pow(key.x,11.)*.00135);
  float shine=pow(key.z,4.);
  vec2 pos=vec2(0.),trail=vec2(0.);
  vec3 c=vec3(0.);
  float impact=impulse();
  float world=action.w;
  float focus=0.;
  if(world<.5) {
    float r=.19+1.04*pow(rnd.x,1.8);
    float a=TAU*rnd.y+(T+look.x)*.12/(.061+r*r);
    float tilt=.218+.056*sin(.28*T)+.34*look.x-.17*pressure()+.13*surge();
    float h=(.178+.017*sin(T*.32)+.016*look.y)*viewScale();
    float incl=clamp(.099+.038*sin(T*.4)+.094*look.y,.043,.32);
    float z=sin(a);
    float height=(rnd.z-.5)*(.006+.105*key.y*key.y)*(1.+r);
    vec2 orbit=vec2(r*cos(a),z*r*incl+height);
    float depth=1.-z*r*.51;
    pos=rot(tilt)*orbit/depth+vec2(0.,.028)+look.xy*.026;
    float edge=length(orbit)/depth;
    float visible=smoothstep(h*.96,h*1.12,edge);
    c=mix(vec3(1.,.157,.02),vec3(1.,.77,.47),key.y)*(.15+shine*4.8)*visible;
    size*=clamp(.66/depth,.43,2.2);
    trail=rot(tilt)*vec2(-z,cos(a)*incl)*(.0011+impact*.023)/depth;
    if(rnd.z<.17){
      float d=fract(key.x-.034*lens.w);
      pos=vec2((rnd.x-.5)*ASPECT,rnd.y-.5)/(d+.14)+.06*look.xy;
      size*=1.15/(d+.42);
      c=mix(vec3(.25,.54,1.),vec3(1.,.62,.28),key.z)*(.1+shine*1.6);
      trail=pos*.003/(.28+d);
    }
    c*=smoothstep(.99,1.15,length(pos-vec2(0.,.028)-look.xy*.026)/(h*(1.+action.x*.21)));
    if(key.z<.12){
      float v=fract(rnd.y-lens.w*.62);
      vec2 jet=vec2((rnd.x-.5)*.023*(1.+3.*v),(.15+v*.59)*sign(key.y-.5));
      pos=rot(tilt)*jet+vec2(0.,.028)+look.xy*.026;
      trail=rot(tilt)*vec2(0.,.005+.013*key.x);
      c=vec3(.23,.65,1.)*(surge()+action.x+impact)*smoothstep(.19,.26,abs(jet.y))*gauss(v*1.55);
    }
  } else if(world<1.5||abs(world-3.)<.5) {
    float depth=fract(rnd.x-lens.w*.018);
    pos=vec2((rnd.y-.5)*ASPECT,fract(rnd.z+.016*T+sin(T*.3+id)*.013)-.5)/(.2+depth);
    pos.x+=.025*sin(id+T*.44);
    pos+=look.xy*(.2-depth*.3);
    float sparkle=.55+.45*sin(3.*T+key.x*TAU);
    float attenuation=world<1.5?smoothstep(-.32,.14,pos.y):smoothstep(.19,.48,length(pos));
    c=(world<1.5?vec3(.41,.77,1.):spectrum(key.y+T*.043))*(.02+1.35*shine*sparkle)*attenuation;
    size*=.79/(depth+.38);
  } else if(world<2.5) {
    // Travel along a helix. Project both the front and the tail of each tracer.
    float z=fract(key.z-lens.w*.22);
    float rad=.18+.95*pow(rnd.x,4.)+.1*rnd.z;
    float phi=floor(rnd.y*18.)/18.*TAU + pow(key.x,3.)*.59+.11*key.y;
    float angle=phi+z*3.7+sin(z*6.+T*.5)*.56+T*.32+look.x*1.4;
    vec2 dir=vec2(cos(angle),sin(angle));
    vec2 axis=vec2(.17*sin(z*4.+T*.5),.12*cos(z*5.+T*.45))+look.xy*.2;
    pos=(dir*rad+axis*.47)/(.21+2.8*z)+axis*.45;
    float pulse=surge()+ignition();
    float trailSize=.00067+.006*key.x*key.x+.023*action.x+.017*impact+.009*pulse;
    vec2 velocity=rot(.88+z*.58)*dir;
    trail=(pos-velocity*rad*(.66+z*2.7))*trailSize/(.14+z);
    size=max(px*.78,(.00052+.00092*pow(key.y,5.))/(z+.3));
    vec3 blue=mix(vec3(.028,.10,1.),vec3(.025,.77,1.),key.x);
    vec3 red=mix(vec3(1.,.022,.21),vec3(1.,.42,.03),key.y);
    vec3 hue=mix(blue,red,smoothstep(-.35,.2,sin(phi*2.+T*.25)));
    c=mix(hue,vec3(.84,.91,1.),sq(rnd.z)*.32)*(.075+pow(key.y,9.)*2.7);
    c*=smoothstep(0.,.18,z)*(1.-smoothstep(.78,1.,z))*(.52+action.x);
    c*=1.-.58*gauss(length(pos-axis*.6)*10.);
    c+=vec3(.09,.31,1.)*shine*gauss((z-.49)*14.)*pulse*.42;
  } else if(world<4.5) {
    int group=i%16;
    vec4 s=shell(group);
    float segment=mod(floor(id/16.),12.);
    float seed=floor(id/192.)+float(group)*721.;
    vec3 rand=hash3(seed),other=hash3(seed+153.);
    float elapsed=s.z-segment*(.011+rand.x*.023);
    float time=max(0.,elapsed);
    float bearing=TAU*rand.y;
    vec2 dir=vec2(cos(bearing),sin(bearing))*sqrt(max(0.,1.-sq(2.*rand.z-1.)));
    bool willow=s.w>1.68||group%5==0;
    bool ring=group%4==1&&!willow;
    if(ring)dir=vec2(cos(bearing),sin(bearing));
    vec2 v=dir*(.19+other.x*.34)*s.w*viewScale();
    if(ring)v=dir*(.28+.17*step(.43,other.y))*s.w*viewScale();
    if(willow)v*=.81;
    float drag=willow?1.1:1.64;
    pos=s.xy+v*(1.-exp(-time*drag))/drag;
    pos.y-=time*time*(willow?.118:.066);
    pos.x+=.018*time*time;
    trail=(v*exp(-time*drag)+vec2(.036,willow?-.236:-.132)*time)*(.009+.014*rand.x);
    if(willow)trail*=1.85;
    size=max(.86*px,(.00084+rand.x*.00132)*s.w)*mix(1.,.3,segment/12.);
    float lit=step(0.,elapsed)*(1.-smoothstep(.71,1.02+other.y*.91,time))*step(.001,s.w);
    lit*=exp(-segment*.23)*(.61+.39*sin(time*18.+seed));
    vec3 flame=willow?vec3(1.,.47,.064):fuel(group,s.z);
    if(ring&&other.y<.43) flame=flame.brg;
    // A delayed secondary break into silver fragments.
    float sub=max(0.,time-.54-.19*other.x);
    if(group%3==2&&other.z>.54){
      pos+=vec2(cos(seed*5.),sin(seed*5.))*.08*sub;
      flame=mix(flame,vec3(.46,.66,1.),smoothstep(.0,.09,sub));
      lit*=1.+6.*gauss((sub-.084)*24.);
    }
    flame=mix(flame,vec3(1.,.69,.3),smoothstep(.88,1.,other.z));
    c=mix(flame,vec3(1.,.83,.54),.64*gauss(time*4.))*lit*4.;
    float glitter=sq(sq(.5+.5*sin(seed*11.+time*14.)));
    c+=vec3(1.,.65,.17)*glitter*lit*smoothstep(.51,1.2,time)*4.13;
    if(segment<.5)c*=2.;
    if(s.z<0.){
      pos=s.xy+vec2(s.z*.16,-s.z*s.z*1.24)+vec2(rnd.x-.5,rnd.y-.5)*.003;
      pos.y-=segment*.004;
      c=vec3(1.,.4,.07)*.16*exp(-segment*.21);
      size*=.78;
      trail=vec2(0.,.003);
    }
    if(pos.y<-.276)c=vec3(0.);
    // Project the reserve sparks onto rippling water below the city.
    if(i>=46080){
      pos.y=-.527-.50*pos.y+.012*sin(seed*31.+T*5.);
      pos.x+=.015*cos(T*7.+pos.y*422.+seed);
      trail=vec2(.015*key.y,.0005);
      c*=.23*sq(key.x);
    }
  } else if(world<6.5) {
    // Charged embers eject radially, slow, then fall back along magnetic loops.
    float phase=fract(rnd.x+.078*T+key.z*.12*T);
    float lon=(rnd.y-.5)*2.57+.19*sin(T*.23+key.z*9.);
    float arc=sin(PI*phase);
    float height=arc*(.026+.47*pow(rnd.z,4.));
    height*=1.+.85*surge();
    float latitude=lon+.16*cos(PI*phase);
    vec2 u=vec2(sin(latitude),cos(latitude));
    float r=.724+.04*sin(T*.16)+.024*action.x;
    vec2 center=vec2(-.13*viewScale(),-.59+.047*sin(T*.29)+.09*look.y);
    mat2 axis=rot(-.28-.12*sin(T*.17)-.19*look.x);
    pos=axis*(center+u*(r+height));
    trail=axis*(u*cos(PI*phase)-vec2(u.y,-u.x)*arc*.25)*(.002+.008*key.y*key.y);
    c=vec3(1.,.12+.44*key.y,.057)*(.11+pow(key.z,6.)*3.2)*arc;
    c*=.68+1.76*gauss((latitude-.49)*9.)*(ignition()+surge());
    size*=.66+.59*rnd.z;
    if(key.x<.08){size*=3.3;c*=.20;focus=.71;}
  } else if(world<8.5) {
    bool rain=world<7.5;
    float z=fract(rnd.x-lens.w*(rain?.047:.33));
    vec2 screenPos=vec2(ASPECT*(rnd.z-.5),fract(rnd.y-T*(.71+.51*key.x))-.5);
    pos=screenPos/(z+.18);
    float len=.004+.008*key.y+.006*action.x;
    trail=(rain?vec2(-.32,.98):vec2(-.12,1.)+pos*(1.2+action.x*4.+surge()*3.7))*len/(z+.28);
    size=max(.47*px,.00043/(z+.16));
    c=(rain?vec3(.21,.42,1.):mix(vec3(.03,.62,1.),vec3(1.,.012,.23),step(.0,pos.x)));
    c*=rain?.081:.2;
    c*=shine*1.55*(1.-smoothstep(.7,1.,z));
    if(rain)c*=.24+action.x+impact+surge()+ignition()*2.;
  } else if(world<9.5){
    float z=rnd.x;
    pos=vec2((rnd.z-.5)*ASPECT,fract(rnd.y+T*(.011+.016*key.y))-.5)/(z+.21);
    pos+=vec2(.031*cos(T*.72+12.*rnd.x),.018*sin(T*.93+id))+.019*look.xy;
    float bubble=gauss((length(pos-lens.xy)-.33*action.y)*25.)*impact;
    bubble+=gauss((length(pos-vec2(0.,.12))-cueTime()*.46)*20.)*surge();
    size*=.7+1.7*sq(1.-z);
    c=vec3(.068,.56,1.)*(.04+shine*1.65)*(z*.28+bubble*9.);
    if(key.x<.135){size*=3.1;c*=.20;focus=.97;}
  } else {
    // Thousands of stems projected in perspective. A chain of oriented
    // quads describes each bowed stem and a much brighter seed at its tip.
    float stem=floor(id/7.);
    vec3 a=hash3(stem+12.3),b=hash3(stem+218.8);
    float segment=mod(id,7.);
    float u=min(1.,(segment+.5)/6.);
    float z=fract(a.x+.012*T);
    float x=(a.y-.5)*ASPECT*1.33;
    float scale=1./(.74+2.4*z);
    vec2 base=vec2((x+.045*look.x)*scale*2.35,.145-.64*pow(1.-z,1.62));
    float hills=.069*sin(x*5.1+z*7.1)+.06*sin(z*11.+x*3.1);
    base.y+=hills-.095;
    float height=scale*(.039+.084*a.z);
    float gust=sin(x*6.+T+z*9.)+.36*cos(z*11.+x*19.+T*1.1);
    float wind=.43+.47*gust;
    float light=0.;
    for(int j=0;j<6;j++){
      vec4 hit=hits[j];
      float r=length((base-hit.xy)*vec2(.92,1.5));
      float wave=gauss((r-hit.z*.58)*15.)*hit.w*exp(-hit.z*1.09);
      light+=wave;
      wind+=sign(x-hit.x)*wave*.84;
    }
    float touch=gauss(length(base-look.zw)*6.3)*(action.x+brush.w);
    float tide=gauss((.136-base.y+.12*abs(x)-cueTime()*.54)*14.)*surge();
    float dawn=gauss((.13-base.y+.1*abs(x)-shot.x*.41)*18.)*ignition();
    light+=1.84*tide;
    wind+=tide*.92;
    wind+=touch*sign(base.x-look.z)*1.12;
    float dx=height*wind;
    pos=base+vec2(dx*u*u,height*u*(1.-.27*abs(wind)));
    trail=vec2(2.*dx*u,height*(1.-.27*abs(wind)))/12.;
    float shimmer=pow(satur(.5+.5*cos(x*15.+z*19.+T*1.34)),4.);
    vec3 glow=mix(vec3(1.,.12,.011),vec3(1.,.68,.17),b.x);
    glow=mix(glow,vec3(.12,.61,1.),satur(light+touch));
    float intensity=.041+shimmer*1.23+light*3.6+touch+dawn*2.91;
    size=max(.66*px,.00092*scale);
    c=glow*intensity*(.021+u*.044)*b.z;
    if(segment>5.5){
      size*=1.52+2.12*b.z;
      trail*=.19;
      c=glow*(.016+intensity*sq(b.y))*2.32;
      if(z<.17){size*=3.;focus=.92;c*=.27;}
    }
    float haze=smoothstep(.0,.12,z)*(1.-smoothstep(.87,1.,z));
    c*=haze;
    if(stem<380.){
      float dz=fract(b.x+T*.039);
      pos=vec2((a.y-.5)*ASPECT,fract(a.x+T*.023)-.62);
      pos+=.022*vec2(sin(T*1.8+stem),cos(T*1.5+stem));
      trail=vec2(0.);
      size=.001+.008*pow(dz,7.);
      focus=dz;
      c=glow*(.21+.20*sin(T*3.+stem))*(1.-dz)*4.;
    }
  }
  if(world<3.5) {
    vec2 offset=pos-lens.xy;
    float wave=gauss((length(offset)-action.y*.96)*11.)*impact;
    pos+=offset/(length(offset)+.01)*wave*.13;
    trail+=offset*(wave*.12+lens.z*.24);
    c*=1.+wave*10.;
    pos=mix(pos,look.zw,action.x*.32*gauss(length(pos-look.zw)*2.));
  }
  pos*=1.+.6*lens.z;
  vec2 corner=vec2((gl_VertexIndex==0||gl_VertexIndex==3||gl_VertexIndex==5)?-1.:1.,
                   (gl_VertexIndex==0||gl_VertexIndex==1||gl_VertexIndex==3)?-1.:1.);
  vec2 axis=normalize(trail+vec2(.0000001,0.));
  vec2 right=vec2(-axis.y,axis.x);
  vec2 offset=axis*corner.x*(length(trail)+size*1.42)+right*corner.y*size*1.42;
  uvLocal=corner;
  tint=vec4(c,focus);
  if(max(c.x,max(c.y,c.z))<.004)pos=vec2(11.);
  gl_Position=vec4((pos+offset)*2./vec2(ASPECT,1.),0.,1.);
}
