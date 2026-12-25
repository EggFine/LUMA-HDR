#include "field.glsl"

// An evolving, branched leader. Shared samples at the fork keep every branch attached.
float channel(float u,float seed,float t){
  float x=u*4.;
  float f=0.,amp=.26;
  for(int i=0;i<7;i++){
    f+=(noise2(vec2(x,seed+t))-.5)*amp;
    x=x*2.21+11.; amp*=.545;
  }
  return f;
}
float discharge(vec2 p,float seed,float t,float width){
  float u=p.y;
  float dx=p.x-channel(u,seed,t)+channel(0.,seed,t);
  float path=abs(dx);
  float core=gauss(path/width)*4.1+gauss(path*130.)*.58+gauss(path*28.)*.084;
  float minor=0.;
  for(int j=0;j<12;j++){
    float i=float(j);
    vec3 v=hash3(i*8.+seed*6.1);
    float fork=.08+.58*v.y;
    float h=fork-u;
    float len=.075+.29*v.x;
    if(h<0.||h>len)continue;
    float x0=channel(fork,seed,t)-channel(0.,seed,t);
    float k=mod(i,2.)<1.?-1.:1.;
    float walk=(.27+v.z*1.19)*h*k;
    float jag=channel(h*2.11,seed+i+1.,t)-channel(0.,seed+i+1.,t);
    float dist=abs(p.x-x0-walk-.42*jag);
    float fade=1.-smoothstep(0.,len,h);
    float line=gauss(dist/(width*.53))+.09*gauss(dist*177.);
    float twig=abs(p.x-x0-walk-.42*jag+k*max(0.,h-.053)*.67);
    minor+=(line+.29*gauss(twig/(width*.39)))*fade;
  }
  return (core+minor)*smoothstep(-.004,.013,u);
}
vec3 skyStorm(vec2 p, float x, float energy){
  vec2 st=vec2(p.x,p.y*1.68)+vec2(T*.034,look.y*.26);
  float low=clouds(st*2.35);
  float fine=clouds(st*7.+vec2(low*3.,T*.04));
  float cover=smoothstep(.08,.42,low+.35*fine-.26);
  float depth=clouds(st*vec2(4.,9.)+fine);
  float rim=gauss((cover-.62)*2.7);
  float lit=gauss((p.x-x)*3.2)*gauss((p.y-.47)*4.);
  vec3 cloudsCol=mix(vec3(.001,.003,.011),vec3(.028,.061,.18),sq(1.-cover));
  cloudsCol+=vec3(.19,.31,.76)*rim*sq(depth)*(.18+lit*1.8);
  cloudsCol+=vec3(.15,.32,1.)*lit*(.036+energy*.49)*(.11+sq(fine)*3.);
  cloudsCol+=vec3(.063,.012,.102)*sq(fine)*sq(1.-depth)*3.;
  return mix(vec3(.009,.025,.067),cloudsCol,smoothstep(.007,.21,p.y));
}
void main(){
  vec2 world=screenPoint();
  float horizon=-.103+.052*look.y;
  float y=world.y-horizon;
  float cycle=T/3.25;
  float a=fract(cycle);
  float seed=19.+floor(cycle);
  float age=a*3.25;
  // The stepped leader catches the sea, then fades into coloured afterglow.
  // Confine the bright pulse to the bolt instead of flashing the whole screen.
  float dischargePower=.004+1.78*exp(-age*2.75)+.21*gauss((a-.963)*14.)+surge()*1.72;
  float held=satur(action.x*2.+impulse()*1.95);
  float endX=mix((h11(seed)-.5)*.66*ASPECT,mix(lens.x,look.z,satur(action.x*5.)),held);
  float energy=dischargePower+.87*held;
  float t=.12*sin(T*1.63)+.041*sin(T*8.);
  vec2 p=vec2(world.x,abs(y));
  float slope=0.,crest=0.;
  if(y<0.) {
    float depth=1./(.019-y);
    vec2 uv=vec2(p.x*depth,depth);
    float swell=sin(uv.y*6.1-T*2.+smoothNoise(uv)*2.4);
    slope=smoothNoise(uv*vec2(1.7,13.7)-vec2(T,T*1.4))-.5;
    slope+=.53*(noise2(uv*vec2(4.8,21.)+T*2.)-.5);
    slope+=swell*.14;
    crest=pow(satur(slope+.28),5.);
    p.x+=slope*(.018+.69*p.y);
    p.y+=p.y*(slope*1.23+.28*swell);
  }
  vec3 c=skyStorm(p,endX,energy);
  float width=max(1.64/screen.y,.00125);
  float bolt=discharge(vec2((p.x-endX)*1.06,p.y),seed,t,width);
  vec3 plasma=vec3(.27,.48,1.);
  c+=plasma*bolt*(energy*2.07+.015+ignition()*1.74);
  float trailLight=gauss((p.y-age*3.7)*10.)*exp(-age*4.);
  c+=vec3(.39,.82,1.)*bolt*trailLight*1.63;
  c+=vec3(.65,.16,1.)*discharge(vec2((p.x+endX*.6+.38*viewScale())*1.7,p.y-.057),seed+13.4,t*.56,width)*.59*gauss((a-.57)*6.);
  c+=flare(p-vec2(endX,.014),vec3(.39,.7,1.),energy*2.3);
  if(y<0.){
    float hz=1./(.018-y);
    vec2 swellField=vec2(world.x*hz*1.52,hz*2.62+T*.83);
    float folds=clouds(swellField+vec2(.5*slope,slope));
    float foam=gauss((folds-.71)*19.)*smoothstep(.02,.23,-y);
    float beam=gauss((p.x-endX)/(.045+abs(y)*.47));
    c=c*(.047+.51*satur(slope+.21))*smoothstep(.06,.57,folds)+vec3(.022,.093,.27)*crest;
    c+=vec3(.18,.46,.71)*foam*sq(satur(slope+.37))*(.11+.87*energy+.56*beam);
    c+=plasma*energy*beam*(.065+crest*3.6);
    c+=vec3(.06,.21,.55)*pow(satur(.93-abs(slope)*4.8),8.)*beam;
    float splash=length(vec2(world.x-endX,y*4.3));
    c+=vec3(.27,.81,1.)*gauss((splash-.53*age)*65.)*sq(slope+.47)*exp(-age*1.82)*(.33+folds);
  }else{
    float spray=gauss((p.y-.125*exp(-age*3.)*abs(sin(97.*p.x)))*86.);
    c+=plasma*spray*gauss((p.x-endX)/(.014+age*.18))*exp(-age*3.1)*1.4;
  }
  c*=.58+.42*gauss((world.x-endX)*2.5);
  pixel=vec4(max(vec3(0.),c),1.);
}
