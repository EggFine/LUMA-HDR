layout(location=0) in vec2 uvLocal;
layout(location=1) in vec4 tint;
layout(location=0) out vec4 pixel;
void main(){
  float r=dot(uvLocal,uvLocal);
  float bokeh=(1.-smoothstep(.48,.61,r))*(.51+.37*exp2(-120.*(r-.43)*(r-.43)));
  pixel=vec4(tint.rgb*mix(exp2(-6.9*r),bokeh,tint.a),0.);
}
