#include "frame.glsl"
#include "cinema.glsl"
#image sceneMap
#image b1
#image b2
#image b3
#image b4
#image b5
#image b6
layout(location=0) in vec2 coord;
layout(location=0) out vec4 pixel;

float maximum(vec3 c){return max(max(c.r,c.g),c.b);}
vec3 displayCurve(vec3 c){
  vec3 x=max(c-vec3(.00048),vec3(0.));
  // A deep toe leaves unlit areas at zero and preserves hue in the shoulder.
  float peak=maximum(x);
  x*=mix(.38,1.,smoothstep(.0,.058,peak));
  vec3 base=x*(2.51*x+.035)/(x*(2.43*x+.59)+.16);
  vec3 hue=x/max(.00001,maximum(x));
  base=mix(base,hue*maximum(base),.16*smoothstep(.2,2.,peak)*(1.-smoothstep(2.,12.,peak)));
  vec3 excess=max(vec3(0.),x-.68);
  vec3 ext=(grade.z-1.)*(1.-exp(-excess*.235));
  vec3 linear=min(base+ext,vec3(grade.z));
  return mix(12.92*linear,1.055*pow(linear,vec3(1./2.4))-.055,step(vec3(.0031308),linear));
}
vec3 streaks(vec2 uv){
  vec3 sum=vec3(0.);
  for(int i=1;i<=5;i++) {
    float x=float(i);
    vec2 stepX=vec2(x*x*.0024/ASPECT,0.);
    vec3 c=TEX(b3,uv-stepX).rgb+TEX(b3,uv+stepX).rgb;
    sum+=max(c-.93,vec3(0.))*(6.-x);
  }
  return sum*.0055*vec3(.59,.72,1.);
}
// Integrate a short shutter along the exit camera's path. Sample the
// linear radiance, before either the shoulder or the display transfer.
vec3 shutter(vec2 uv, vec2 focus,vec3 sharp){
  float id=action.w;
  float k=optics.x*smoothstep(.24,.81,shot.y);
  if(k<.002)return sharp;
  vec2 d=uv-focus;
  vec2 tangent=vec2(-d.y/ASPECT,d.x*ASPECT);
  vec2 movement=d*.12+tangent*.021;
  if(id==0.||id==5.||id==10.||id==3.)movement=.12*tangent+.03*d;
  if(id==7.||id==1.)movement=vec2(.029,d.y*.12);
  if(id==8.||id==2.)movement=d*.39;
  if(id==6.||id==11.||id==9.)movement=vec2(.017,.043)+d*.03;
  vec3 sum=vec3(0.);
  for(int n=1;n<=7;n++){
    float t=float(n)*.125;
    sum+=TEX(b1,uv-movement*k*t).rgb*(1.-t);
  }
  return mix(sharp,sum/3.5,.78*k);
}
void main(){
  // The blackout bypasses the entire lens response, including the dither.
  if(shot.x<=0.){pixel=vec4(0.,0.,0.,1.);return;}
  vec2 p=coord-.5;
  vec2 ratio=vec2(ASPECT,1.);
  vec2 dir=p*ratio;
  vec2 origin=emitterPosition(action.w);
  vec2 ray=cameraRay(dir,origin);
  vec2 uv=uvBuffer(ray/ratio+.5);
  float shock=gauss((length(dir-lens.xy)-action.y*.95)*9.)*impulse();
  float k=.00062*length(dir)+shock*.006+optics.w*.007+.0017*shot.w;
  vec2 dv=(uv-.5)*k;
  vec3 c=TEX(sceneMap,uv).rgb;
  c.r=TEX(sceneMap,uv+dv).r;
  c.b=TEX(sceneMap,uv-dv).b;
  c=shutter(uv,uvBuffer(origin/ratio+.5),c);
  vec3 nearGlow=TEX(b1,uv).rgb*.21+TEX(b2,uv).rgb*.19+TEX(b3,uv).rgb*.17;
  vec3 farGlow=TEX(b4,uv).rgb*.128+TEX(b5,uv).rgb*.145+TEX(b6,uv).rgb*.19;
  vec3 bloom=max(nearGlow-.029,vec3(0.))+max(farGlow-.012,vec3(0.));
  // Film halation is strongest on the dark side of high-contrast edges.
  float rim=max(0.,maximum(nearGlow)-.31-maximum(c)*.28);
  bloom+=vec3(.091,.016,.002)*rim;
  if(action.w!=9. && action.w!=11.)bloom+=streaks(uv);
  float localGlow=1.;
  if(action.w<.5){
    vec2 d=ray-vec2(0.,.028)-look.xy*.026;
    float r=length(d)/((.178+.017*sin(T*.32)+.016*look.y)*viewScale()*(1.+action.x*.21));
    localGlow=mix(.009,1.,smoothstep(.75,1.08,r));
  }
  c+=bloom*grade.y*localGlow*(.82+.31*shot.w);
  c*=optics.y*(1.+.23*action.x)*(1.-.82*pressure()+.36*surge());
  c=exposeShot(c,dir,origin);
  c*=grade.x*(1.-.63*smoothstep(.18,.77,length(p)));
  vec3 coded=displayCurve(c);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float grainLevel=smoothstep(.012,.17,maximum(coded))*(1.-smoothstep(.54,1.2,maximum(coded)));
  pixel=vec4(clamp(coded+(grain-.5)*grainLevel/213.,vec3(0.),vec3(grade.z<=1.?1.:6.)),1.);
}
