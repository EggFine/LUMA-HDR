#include "field.glsl"

// A dome of hot convection cells under bundles of magnetic field lines.
// Coordinates are tangent distance along the limb and altitude above it.
vec3 prominence(vec2 surface,float offset,float scale,float seed) {
  vec2 q=surface-vec2(offset,0.);
  q/=scale;
  q.x+=q.y*(.18+.17*sin(seed+T*.29));
  q.y*=.83;
  float r=length(q);
  if(r>1.63)return vec3(0.);
  float a=atan(q.y,q.x+.00001);
  float t=T*.17+seed;
  vec2 uv=vec2(r*5.,a*1.9-t);
  float twist=clouds(uv*.99+seed);
  float wave=sin(a*3.+twist*3.+t*4.6);
  float tube=r+.093*wave+.24*(twist-.5);
  float n=noise2(vec2(tube*41.,a*2.5-t*2.8));
  float fine=noise2(vec2(tube*113.+2.*n,a*4.1-t*5.));
  float bundle=gauss((tube-.92)*6.2)+.53*gauss((tube-.56)*15.);
  float arc=gauss((tube-1.12)*83.)+.58*gauss((tube-.806)*58.);
  float filaments=pow(satur(.57*n+.43*fine),4.);
  float strength=(bundle*(.03+5.2*filaments)+arc*(.08+.75*n))*sq(.36+twist);
  vec3 hot=mix(vec3(1.,.026,.001),vec3(1.,.44,.035),satur(filaments*2.4+arc*.31));
  return hot*strength*(.53+.75*sq(sin(a+t*2.5)))*(1.-smoothstep(1.18,1.43,r));
}
vec3 photosphere(vec3 n){
  n.xz=rot(.104*T+look.x*1.43)*n.xz;
  n.yz=rot(.21*sin(T*.19)+look.y*.63)*n.yz;
  vec2 p=vec2(n.x+.28*n.z,n.y+.36*n.z)*4.5;
  vec2 d=vec2(clouds(p+T*.041),clouds(p+13.7-T*.057))-.5;
  vec2 cell=p+rot(1.4)*d*.61;
  float large=clouds(cell*.88);
  float ridges=clouds(cell*4.1+.53*d+T*.048);
  vec2 uv=cell*29.+d*7.6;
  float granules=abs(smoothNoise(uv)-.51)+.44*abs(noise2(uv*2.17)-.49);
  float veins=gauss((ridges-.57)*25.);
  float flareline=gauss((large-.565)*109.)*gauss((ridges-.38)*4.);
  float spots=smoothstep(.24,.52,large+.19*(ridges-.5));
  float f=(.29+granules)*(ridges*.96+.28)*(.08+spots*.97);
  f*=.81+.38*noise2(cell*92.);
  float waves=gauss((length(n.xy-vec2(-.2,.68))-action.y*.93)*28.)*impulse();
  float l=pow(max(.005,f),2.39)*2.13+(.047+.54*granules)*veins*spots+flareline*.76+waves;
  // Fine incandescent cracks survive between the darker convective cells.
  float magnetic=abs(sin(32.*large+9.*ridges+.3*T));
  l+=gauss(magnetic*14.)*sq(granules)*(.71+2.1*surge());
  vec3 red=vec3(1.,.046,.002);
  return l*mix(red,vec3(1.,.54,.093),satur(l*.59))+vec3(.053,.0016,0.)*spots;
}
void main(){
  vec2 p=screenPoint();
  float angle=.28+.12*sin(T*.17)+.19*look.x;
  p=rot(angle)*p;
  vec2 center=vec2(-.13*viewScale(),-.59+.047*sin(T*.29)+.09*look.y);
  float radius=.724+.04*sin(T*.16)+.024*action.x;
  vec2 d=p-center;
  float r=length(d);
  float h=r-radius;
  float a=atan(d.x,d.y+.00001);
  float longitude=radius*a;
  vec2 surface=vec2(longitude,h);
  float landmark=.405*viewScale()-.19*sin(.023*T+look.x*.46);
  float blast=ignition()+surge();
  float travel=surge()>.02?max(0.,cueTime()):max(0.,shot.x);
  float release=length(vec2(landmark-longitude,h));
  float air=clouds(vec2(longitude*17.+T*.13,h*6.-T*.34));
  float spray=noise2(vec2(longitude*423.+air*9.,h*45.-T*2.6));
  float fringe=.002*spray+.009*(air-.49);
  vec3 c;
  if(h<fringe) {
    vec2 n=d/radius;
    float z=sqrt(max(0.,1.-dot(n,n)));
    c=photosphere(vec3(n,z))*(.37+z*.81);
    c*=mix(1.,.32,smoothstep(.04,.6,-h));
    c*=.62+.53*gauss(h*3.8);
    c+=vec3(1.,.21,.008)*gauss((release-.71*travel)*31.)*blast*air*1.33;
  } else {
    c=starSky(p*.59)*.49;
    c+=vec3(.069,.008,.002)*air*air*gauss(h*3.);
    float plume=exp(-max(0.,h)*(16.+15.*spray));
    c+=vec3(1.,.13,.009)*plume*(.086+.71*sq(spray))*sq(.18+air);
    float drift=.023*T+look.x*.46;
    vec2 local=vec2(longitude+sin(drift)*.19,h);
    c+=prominence(local,.37*viewScale(),(.186+.067*surge())*viewScale(),1.7)*(1.37+2.64*blast);
    c+=prominence(local,-.27*viewScale(),.098*viewScale(),5.);
    c+=prominence(local,.76,.059,17.2);
    vec2 touch=rot(angle)*look.zw-center;
    float pinch=radius*atan(touch.x,touch.y+.0001);
    float reach=.08+action.x*.21+impulse()*.12;
    c+=prominence(surface,pinch,reach,11.2)*(action.x+impulse())*3.7;
    float rim=longitude-landmark+.39*h;
    float plumeMask=gauss(rim/(.023+.38*h))*gauss(h/(.021+.91*travel));
    float plumeGas=pow(smoothNoise(vec2(rim*163.+10.*air,(h-travel)*11.)),3.);
    c+=vec3(1.,.29,.036)*blast*plumeMask*(.11+plumeGas*3.);
  }
  c+=vec3(1.,.34,.025)*(.21+air*spray)*gauss((h-fringe)*60.);
  c+=vec3(1.,.64,.19)*gauss((h-fringe)*570.)*2.2;
  c+=flare(rot(.07)*(surface-vec2(landmark,.003)),vec3(1.,.39,.075),1.9+1.36*sin(T*1.9)+5.*surge());
  c+=vec3(1.,.55,.125)*gauss(release*25.)*(.52+1.6*blast);
  pixel=vec4(c,1.);
}
