layout(location=0) out vec2 coord;
void main(){
  vec2 p=vec2(gl_VertexIndex==1?2.:0.,gl_VertexIndex==2?2.:0.);
  gl_Position=vec4(p*2.-1.,0.,1.);
  coord=p;
}
