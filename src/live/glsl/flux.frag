#include "field.glsl"

void main() {
  vec2 p=screenPoint();
  vec2 axis=vec2(.17*sin(4.+T*.5),.12*cos(5.+T*.45))+look.xy*.2;
  vec2 d=p-axis*.61;
  float r=max(.0001,length(d));
  float theta=atan(d.y,d.x);
  float stream=lens.w*.77;
  vec3 c=vec3(.001,.001,.009);
  // Sheets of plasma corkscrew down the light cone at different speeds.
  for(int j=0;j<4;j++){
    float n=float(j);
    float z=.13/(r+.037+n*.08);
    float a=theta+.97*z+sin(z*2.4+T*.31+n)*.76+.34*T+n*.68;
    float u=a*3.+sin(z*3.+n+T)*.29;
    vec2 f=vec2(sin(a),cos(a));
    float knots=noise2(f*2.+vec2(z+stream*.22,n*11.3));
    float flow=u*(2./3.)+.45*knots;
    float lanes=noise2(vec2(sin(flow)*24.,z*1.2+stream+cos(flow)*16.));
    float fibre=pow(noise2(vec2(sin(flow)*88.,stream+z*1.7+cos(flow)*63.)),6.);
    float value=gauss(sin(flow*1.5)*5.)*(.16+.72*lanes)*(1.+fibre*6.);
    value*=.82*sq(knots)*(.28+.72*gauss((z-.41)*2.));
    vec3 cool=mix(vec3(.009,.034,.89),vec3(.014,.83,1.),knots);
    vec3 heat=mix(vec3(1.,.007,.16),vec3(.84,.07,.72),lanes);
    vec3 tint=mix(heat,cool,smoothstep(-.34,.34,sin(a*2.+n*.2)));
    c+=tint*(value+.012*knots);
  }
  c*=smoothstep(.03,.175,r);
  // The front advances down the light cone. A moving purple edge turns gold
  // as each reflected gate catches up with the viewer.
  float beat=max(0.,cueTime());
  float wave=gauss((r-beat*.76)*29.)*surge();
  float arrival=gauss((r-shot.x*.95)*27.)*ignition();
  float seam=pow(abs(cos(theta*16.+3.*r)),24.);
  c+=mix(vec3(.13,.043,1.),vec3(1.,.47,.064),seam)*(wave+arrival)*(.17+seam*2.3);
  // Curved gates project out from the vanishing point and rush past on boost.
  float phase=fract(.26*lens.w);
  float flight=1./(1.1-phase);
  float swirl=theta+.52*T+flight*.24;
  float edge=r*(1.+.081*cos(6.*swirl))-.108*flight;
  float led=gauss(edge*590./sqrt(flight))+.11*gauss(edge*85.);
  float notch=gauss((edge+.009*flight)*625.)*step(.49,fract(theta*72./TAU));
  vec3 rim=mix(vec3(.054,.62,1.),vec3(.95,.019,.07),.5+.5*sin(swirl*3.));
  c+=rim*(led+notch*.75)*(.24+.66*action.x+1.13*impulse())*smoothstep(.0,.26,phase)*(1.-smoothstep(.88,1.,phase));
  vec3 core=mix(vec3(.09,.3,1.),vec3(1.,.45,.19),surge());
  c+=flare(d,core,.48+.24*sin(T*2.3)+action.x*3.+surge()*4.6);
  c+=core*gauss(r*24.)*(.42+surge());
  pixel=vec4(c,1.);
}
