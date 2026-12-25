#include "field.glsl"
#include "pyro.glsl"

void main(){
  vec2 p=screenPoint();
  float y=p.y+.276;
  float distortion=0.;
  if(y<0.){
    vec2 flow=vec2(p.x,.31)/(.025-y);
    distortion=noise2(flow*vec2(4.2,69.)+vec2(T*.42,T*1.2))-.5;
    p.y=-p.y-.552+distortion*.18;
    p.x+=distortion*.047;
  }
  vec2 q=p+look.xy*.034;
  float haze=clouds(q*vec2(4.,6.)+vec2(T*.053,8.7));
  vec3 c=vec3(.0006,.0007,.004)+vec3(.003,.008,.029)*gauss(y*5.);
  c+=stars(q,105.,.048);
  c+=vec3(.015,.012,.049)*haze*haze;
  for(int j=0;j<16;j++){
    vec4 s=shell(j);
    if(s.z<0.||s.z>2.8)continue;
    vec2 d=p-s.xy;
    vec3 flame=fuel(j,s.z);
    float age=s.z;
    float r=length(d);
    float fine=noise2(q*vec2(52.,74.)+vec2(T*.12,0.));
    float smoke=gauss(r*6./s.w)*sq(haze+.1)*(.54+.36*fine);
    float energy=exp(-age*1.4);
    c+=flame*smoke*energy*.32;
    float echo=gauss((r-.22*age)*15.)*gauss((age-.41)*2.)*sq(haze);
    c+=flame*echo*.19;
    c+=flare(d,mix(flame,vec3(1.,.79,.47),.27),2.34*exp(-age*9.));
    float rolling=gauss((r-(.11+.28*age))*23.)*energy;
    c+=flame*rolling*pow(haze,3.)*.62;
    float radius=(1.-exp(-age*1.64))*.29*s.w*viewScale();
    if(y<0.){
      float smear=gauss((r-radius)*18.);
      float wake=pow(noise2(vec2(p.x*12.,p.y*226.+T)*1.5),5.);
      c+=flame*energy*(.26*smear+1.9*wake)*gauss(r*4.8);
      c+=flame*gauss((p.x-s.x)*10.)*wake*gauss(y*3.)*energy*1.17;
    }
  }
  float street=floor(138.*q.x);
  float skyline=.011+.036*h11(street)+.052*pow(h11(street+201.),12.);
  if(y<0.)c+=vec3(.064,.17,.62)*pow(satur(.5+distortion),7.);
  if(abs(y)<skyline){
    c*=.09;
    float lit=noise2(floor(q*vec2(485.,439.))+1.);
    c+=mix(vec3(1.,.32,.083),vec3(.046,.55,1.),h11(street))*pow(lit,11.)*.62;
  }
  c+=vec3(.57,.23,.052)*gauss(y*450.)*noise2(vec2(street,4.))*.25;
  if(y<0.)c*=.35+distortion*.69;
  pixel=vec4(c,1.);
}
