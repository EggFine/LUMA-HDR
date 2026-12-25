// Lens-space coordinates use screen height as their common unit, Y up.
// Every iris closes on a feature of the outgoing shot. The next shot opens
// from a new emitter after the cut, while the world behind the shutter is live.
vec2 emitterPosition(float id){
  vec2 v=look.xy;
  float s=viewScale();
  if(id<.5){
    float h=(.178+.017*sin(T*.32)+.016*v.y)*s;
    return vec2(0.,.028)+v*.026+rot(.218+.056*sin(T*.28)+.34*v.x)*vec2(-h*1.05,.0);
  }
  if(id<1.5)return vec2(-.29*s-.103*v.x-.024*sin(T*.19),.183-.171+.045*v.y);
  if(id<2.5)return (vec2(.17*sin(4.+T*.5),.12*cos(5.+T*.45))+v*.2)*.61;
  if(id<3.5)return vec2(-.073,.171)*min(1.,ASPECT*1.11);
  if(id<4.5)return vec2(.0,.112);
  if(id<5.5)return vec2(.026,.01);
  if(id<6.5){
    float tilt=.28+.12*sin(T*.17)+.19*v.x;
    vec2 centre=vec2(-.13*s,-.59+.047*sin(T*.29)+.09*v.y);
    float radius=.724+.04*sin(T*.16)+.024*action.x;
    float lon=(.405*s-.19*sin(.023*T+v.x*.46))/radius;
    return rot(-tilt)*(centre+radius*vec2(sin(lon),cos(lon)));
  }
  if(id<7.5)return vec2((h11(19.+floor(T/3.25))-.5)*.66*ASPECT,-.103+.052*v.y);
  if(id<8.5)return vec2(.046*v.x,-.061+.085*v.y);
  if(id<9.5)return vec2(.054*sin(.44*T),.129+.056*cos(.57*T))+.101*v;
  if(id<10.5)return v*.165+vec2(.046*cos(T*.37),.035*sin(T*.54));
  return vec2(.235*s+v.x*.15,.16+.026*v.y+.061*cos(T*.21));
}
vec3 spectrumOf(float id){
  if(id<.5)return vec3(1.,.48,.094);
  if(id<1.5)return vec3(.13,1.,.697);
  if(id<2.5)return vec3(.21,.42,1.);
  if(id<3.5)return vec3(.92,.47,1.);
  if(id<4.5)return vec3(1.,.42,.067);
  if(id<5.5)return vec3(.96,.08,.35);
  if(id<6.5)return vec3(1.,.246,.018);
  if(id<7.5)return vec3(.22,.43,1.);
  if(id<8.5)return vec3(1.,.076,.25);
  if(id<9.5)return vec3(.028,.62,1.);
  if(id<10.5)return vec3(.1,1.,.69);
  return vec3(1.,.58,.13);
}
float wedge(vec2 q, float n){
  float a=atan(q.y,q.x+.00001);
  return cos(mod(a+PI/n,TAU/n)-PI/n)*length(q);
}
vec2 cameraRay(vec2 p,vec2 origin){
  float id=action.w;
  float t=max(0.,shot.x),k=optics.w;
  float kinetic=optics.x;
  vec2 q=p-origin;
  float r=length(q);
  float pull=exp(-t*1.8);
  float drift=.018+.013*sin(.42*T+id*.78);
  float zoom=drift+pull*.143+.023*shot.w+.032*pressure()-.009*surge();
  float roll=.014*sin(T*.36+id);
  vec2 dolly=vec2(0.);
  // The camera rolls around the singularity, skims water, races down
  // the street and through the tunnel, then slows in the deep sea.
  if(id<.5){
    roll+=.19*pull+.76*k*(1.-smoothstep(.07,1.2,r));zoom+=.64*k*k;
  }else if(id<1.5){
    dolly.y=.14*k;roll*=.23;
  }else if(id<2.5){
    zoom+=.68*k+.23*pull;roll+=.50*k-.28*pull;
  }else if(id<3.5){
    roll+=.32*k;zoom+=.26*k;
    float a=atan(q.y,q.x+.00001);
    dolly+=.044*k*k*vec2(sin(floor(a*2.86)*8.),cos(floor(a*2.86)*.8));
  }else if(id<4.5){
    dolly.y=.24*k*k;zoom+=.15*k;
  }else if(id<5.5){
    roll+=.94*k*gauss(r*2.6);zoom+=.34*k;
  }else if(id<6.5){
    zoom+=.21*pull+.26*k;roll+=.078*pull-.18*k;
  }else if(id<7.5){
    roll=.016*sin(T*1.2);dolly.y=-.082*k;zoom+=.135*k;
  }else if(id<8.5){
    zoom+=.69*k+.19*pull;roll=.02*sin(T*.61)+.12*k;
  }else if(id<9.5){
    zoom+=.086*k;dolly=.042*vec2(sin(T*.51),.34*sin(.68*T)+3.*k);
  }else if(id<10.5){
    roll+=.57*pull+.71*k;zoom+=.44*k;
  }else{
    dolly.y=-.175*k;roll*=.24;
  }
  float kick=shot.w*gauss(t*2.8);
  dolly+=vec2(sin(t*43.),cos(t*34.))*kick*.0024;
  vec2 view=origin+rot(roll*kinetic)*q*(1.-kinetic*min(zoom,.82))+dolly*kinetic;
  return clamp(view,-.499*vec2(ASPECT,1.),.499*vec2(ASPECT,1.));
}

// Arrival times for the expanding illumination and the retreating shadow.
// Preserve strongly different silhouettes even for arbitrary manual cuts.
float lightPath(vec2 q,float id,float phase,bool closing){
  float r=length(q);
  float a=atan(q.y,q.x+.00001);
  if(id<.5){
    vec2 u=rot(-.23)*q;
    return length(u*vec2(.38,1.25))+.063*min(1.,r*5.)*sin(a*2.+r*9.+phase);
  }
  if(id<1.5){
    return .47*abs(q.x)+abs(q.y-.078*sin(6.2*q.x))*.52+.026*sin(19.*q.x-2.*phase);
  }
  if(id<2.5)return r*(.77+.17*cos(a*6.+3.*phase));
  if(id<3.5){
    float sector=floor((a+PI)*3.81972);
    return wedge(q,6.)*(.43+.54*h11(sector+19.));
  }
  if(id<4.5){
    if(closing)return abs(q.x)*.78+max(.0,-q.y)*.21+abs(q.y)*.12;
    return r*(.79+.13*sin(17.*a)+.06*sin(a*37.));
  }
  if(id<5.5)return r*(.72+.16*sin(5.*a+13.*r+phase*2.)+.09*cos(11.*a-7.*r));
  if(id<6.5){
    vec2 u=rot(.76)*q;
    return closing?length(q-vec2(.22,-.26))*.74:length(u*vec2(.32,.94));
  }
  if(id<7.5){
    if(closing)return abs(q.y)*1.04+.14*abs(q.x);
    return abs(q.x+.082*sin(q.y*15.)*smoothstep(.0,.22,q.y))*.68+abs(q.y)*.16;
  }
  if(id<8.5)return abs(q.y)*.93+.24*abs(q.x)+abs(abs(q.x)*.44-abs(q.y))*.28;
  if(id<9.5)return length(q*vec2(.84,.64))+.023*sin(q.y*27.+q.x*8.)*sin(q.x*16.);
  if(id<10.5)return wedge(rot(phase*.68)*q,6.)*(.86+.084*cos(a*12.));
  return abs(q.y)*.81+abs(q.x)*.35+.041*sin(q.x*6.+phase)*sin(q.y*9.);
}
float blade(vec2 p,float ratio){
  return gauss(p.y/ratio)*gauss(p.x);
}
vec3 diffraction(vec2 p,vec2 origin,vec3 tint){
  vec2 q=p-origin;
  float r=length(q);
  vec3 hot=mix(tint,vec3(1.),.69);
  float id=action.w;
  float width=.12+.157*shot.w;
  float angle=atan(q.y,q.x+.00001);
  vec2 axis=q;
  if(id<.5)axis=rot(-.22-.34*look.x)*q;
  else if(id==1.)axis=rot(1.3)*q;
  else if(id==3.||id==10.)axis=rot(.79)*q;
  else if(id==6.)axis=rot(.044)*q;
  else if(id==9.)axis=rot(.36)*q;
  bool organic=id==9.||id==4.||id==5.;
  float streak=(blade(axis/width,.003)+.055*blade(axis/(width*1.3),.037))*(organic?.034:.77);
  float star=(blade(rot(.84)*axis/.126,.008)+blade(rot(-.84)*axis/.126,.008))*(organic?.05:.32);
  float core=gauss(r*172.)*27.+gauss(r*49.)*4.35;
  // Break up the diffraction pattern with irregular, slowly moving blades.
  float rotAngle=angle+.09*shot.x;
  float rays=0.;
  for(int i=0;i<3;i++){
    float angleCell=rotAngle*(23.+27.*float(i))/TAU+id;
    float fade=fract(angleCell);
    float grid=mix(h11(floor(angleCell)+79.),h11(floor(angleCell)+80.),fade*fade*(3.-2.*fade));
    rays+=grid*.3333;
  }
  rays=pow(rays,3.);
  vec3 c=hot*(core+streak*1.9+star);
  c+=tint*(1.26*gauss(r*13.)+.078*gauss(r*5.8)+rays*gauss(r*6.6)*.51);
  if(id==7.) c+=hot*2.1*blade(q/vec2(.061,.39),.007);
  if(id==0.||id==2.||id==10.){
    float edge=r-(.025+.51*shot.x);
    c+=tint*(.4+rays*2.)*(gauss(edge*332.)+.17*gauss(edge*57.));
  }
  if(id==1.||id==9.) c+=tint*.54*gauss((q.x-.24*q.y)*15.)*gauss(q.y*2.9)*rays;
  if(id==5.||id==4.) c*=.26+.76*rays;
  if(id==11.) c*=1.-smoothstep(.06,.21,-q.y);
  if(id==6.) c*=.63+.55*smoothstep(-.1,.16,q.y);
  return c*shot.w;
}
// A match cut carries one luminous feature from the outgoing shot toward
// the next shot's focal point. Each gesture resolves completely before black.
vec3 lightBridge(vec2 p,vec2 origin,vec3 incoming) {
  float k=optics.w;
  float id=action.w;
  vec2 destination=emitterPosition(cut.z);
  vec2 q=p-mix(origin,destination,smoothstep(.43,1.,k));
  float r=length(q);
  float a=atan(q.y,q.x+.0001);
  float u=1.-k;
  float radius=u*.41;
  float seed=floor((a+PI)*33.);
  float spark=h11(seed+id*17.);
  vec3 color=mix(spectrumOf(id),incoming,k);
  float light=0.;
  if(id==6.){
    // A crescent of the sun contracts to the photon ring.
    vec2 d=p-mix(origin,vec2(.0,.028),k);
    float arc=length(d)-(.152+u*.78);
    float ripple=sin(a*42.+8.*k)*sin(a*13.+u*5.);
    light=(gauss(arc*523.)+.13*gauss(arc*48.))*(.44+.23*ripple+gauss(length(d+vec2(.152+u*.78,0.))*11.));
    light+=.28*gauss((arc+.008*ripple)*290.);
  }else if(id==0.){
    // The two jets draw together, becoming the return stroke.
    float x=q.x+.27*q.y*u-.024*sin(q.y*23.+u*4.)*k;
    x+=.004*sin(187.*q.y+sin(59.*q.y));
    light=(gauss(x*487.)*gauss(q.y*1.97)+.16*gauss(x*66.))*smoothstep(.03,.19,abs(q.y));
  }else if(id==7.){
    float ripple=q.y-.035*u*sin(36.*q.x+8.*k);
    light=gauss(ripple*580.)*gauss(q.x*2.7)*(.45+.28*cos(68.*q.x))+.54*gauss((r-.024)*244.);
  }else if(id==1.){
    float y=q.y-u*.33*sin(4.1*q.x);
    light=gauss(y*34.)*(.045+.14*sq(cos(q.x*46.)))*gauss(q.x*1.25);
  }else if(id==8.||id==2.){
    // Travelling tail lights, first stretched into streaks, then defocused.
    float trail=fract(spark+.82*k);
    float span=id==2.?.015:.061;
    float rays=gauss((fract((a+PI)*33.)-.5)*(id==2.?4.:7.));
    light=rays*gauss((r-.63*trail)/span)*sq(spark)*smoothstep(.049,.29,r);
    if(id==8.)light+=.46*gauss((abs(q.x)+q.y*2.)*140.)*gauss(r*2.);
  }else if(id==9.||id==3.||id==10.){
    float n=id==9.?3.:(id==3.?6.:8.);
    float offset=id==9.?.071*sin(3.*a+5.*k)*u:0.;
    float edge=wedge(rot(.44*k)*q,n)-radius-offset;
    light=(.14+.76*sq(cos(a*n+3.*k)))*gauss(edge*285.)*spark;
    if(id==9.)light+=gauss((r-radius)*26.)*pow(spark,6.)*.38;
    color=mix(color,spectrum((a+.66*k)/PI),.67);
  }else if(id==5.){
    float y=q.y-.32*u*cos(q.x*6.4+7.6*k);
    float j=h11(floor((q.x+1.)*174.));
    light=gauss((y+.148*(j-.5))*353.)*j*gauss(q.x*1.7);
  }else if(id==11.){
    float drift=q.x-.004*sin(q.y*32.);
    light=gauss(drift*353.)*gauss((q.y+.12)*8.)*(.42+.28*cos(218.*q.y));
  }else{
    float ring=abs(r-.47*u*spark);
    light=gauss(ring*125.)*sq(spark)*gauss((fract((a+PI)*33.)-.5)*4.3);
  }
  float aperture=smoothstep(.23,.72,k)*(1.-smoothstep(.83,.998,k));
  float central=(id==6.||id==9.||id==0.)?.02:.43;
  return (color*light+mix(color,vec3(1.),.51)*gauss(r*117.)*central)*aperture;
}
vec3 exposeShot(vec3 color,vec2 p,vec2 origin){
  if(optics.x<.001)return color*smoothstep(.0,.82,shot.z)*(1.-optics.w);
  float outT=shot.y;
  float id=action.w;
  vec2 q=p-origin;
  float strength=optics.x;
  vec3 tint=spectrumOf(id);
  if(shot.z<1.){
    float f=shot.z;
    float path=max(0.,lightPath(q,id,f,false));
    float front=f*(.79+.22*ASPECT)+f*f*f*(.73+.31*ASPECT);
    float edge=path-front;
    float visible=1.-smoothstep(-.087,.057,edge);
    float begin=smoothstep(.0,.58,f);
    float gate=mix(begin,visible,strength);
    // Highlights respond first. The ground and the shadows settle more slowly.
    float peak=max(color.r,max(color.g,color.b));
    float fill=mix(.027+.22*begin,1.,smoothstep(.08,.98,f));
    float fire=smoothstep(.04,1.2,peak);
    float arrival=mix(fill,1.+shot.w*(1.27+fire),fire);
    vec3 scatter=tint*gauss(edge*16.)*shot.w*(.08+.12*fire);
    color=color*gate*arrival*optics.z+scatter;
  }
  if(shot.w>.0005)color+=diffraction(p,origin,tint);
  if(outT>0.){
    float d=max(0.,lightPath(q,id,1.-outT,true));
    float front=(1.-optics.w)*(1.04+.34*ASPECT)-.058;
    if(id==6.) {
      // A travelling occluder covers the star and leaves the rim of
      // the next singularity, rather than drawing a circle across the sun.
      vec2 disc=p-mix(origin,vec2(.0,.028),optics.w);
      float eclipse=length(disc)-(.152+(1.-optics.w)*.78);
      color*=1.-smoothstep(.25,.67,optics.w)*(1.-smoothstep(-.015,.018,eclipse));
    }
    float edge=d-front;
    float last=1.-smoothstep(.83,1.,outT);
    float gate=1.-smoothstep(-.083,.096,edge);
    vec3 ember=mix(tint,spectrumOf(cut.z),smoothstep(.56,.96,outT));
    float filament=gauss(edge*142.)*.14+.036*gauss(edge*19.);
    vec3 light=ember*filament*smoothstep(.25,.8,outT)*smoothstep(.003,.23,max(max(color.x,color.y),color.z));
    vec3 carry=lightBridge(p,origin,spectrumOf(cut.z));
    color=mix(color*(1.-optics.w),color*gate*(1.-.84*optics.w)+light+.83*carry,strength)*last;
  }
  return color;
}
