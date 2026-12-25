#include "frame.glsl"
#image currentMap
layout(location=0) in vec2 coord;
layout(location=0) out vec4 pixel;
void main(){
  vec2 rad=coord-.5;
  vec2 uv=uvBuffer(.5+rot(-lens.z*.42)*rad*(1.-.57*lens.z));
  vec4 ink=TEX(currentMap,uv);
  vec2 e=2./screen.xy;
  float gx=TEX(currentMap,uv+vec2(e.x,0.)).a-TEX(currentMap,uv-vec2(e.x,0.)).a;
  float gy=TEX(currentMap,uv+vec2(0.,e.y)).a-TEX(currentMap,uv-vec2(0.,e.y)).a;
  vec3 normal=normalize(vec3(gx,gy,.046));
  float spec=pow(max(0.,dot(normal,normalize(vec3(.6,.37,.65)))),16.);
  float slope=1.-normal.z;
  vec3 light=ink.rgb*(.56+slope*4.87)+spec*(.81+ink.rgb*2.1);
  float neutral=min(ink.r,min(ink.g,ink.b));
  light*=1./(1.+1.15*neutral);
  float filigree=gauss(sin(ink.a*22.+.67*T)*6.);
  light+=filigree*(.07+ink.rgb.bgr*1.4)*slope;
  light+=vec3(.28,.7,1.)*gauss((normal.x-.56)*14.)*slope;
  light+=pow(ink.a,2.)*.021;
  float rim=gauss((normal.x+.46)*24.)*gauss((normal.y-.045)*9.);
  light+=rim*(ink.rgb+vec3(.89,.69,.52))*(1.2+3.*surge());
  pixel=vec4(light,1.);
}
