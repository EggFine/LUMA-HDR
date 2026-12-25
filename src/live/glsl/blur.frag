#include "frame.glsl"
#image sourceMap
layout(location=0) in vec2 coord;
layout(location=0) out vec4 pixel;
void main() {
  vec2 uv=uvBuffer(coord);
#ifdef GPU
  vec2 dx=1./vec2(textureSize(sampler2D(sourceMap,linearSample),0));
#else
  vec2 dx=1./vec2(textureSize(sourceMap,0));
#endif
  vec2 o=dx*1.11, r=dx*.55;
  vec3 sum=TEX(sourceMap,uv).rgb*.25;
  sum+=.1225*(TEX(sourceMap,uv+o).rgb+TEX(sourceMap,uv-o).rgb+
       TEX(sourceMap,uv+vec2(o.x,-o.y)).rgb+TEX(sourceMap,uv-vec2(o.x,-o.y)).rgb);
  sum+=.065*(TEX(sourceMap,uv+vec2(r.x*3.,0.)).rgb+TEX(sourceMap,uv-vec2(r.x*3.,0.)).rgb+
       TEX(sourceMap,uv+vec2(0.,r.y*3.)).rgb+TEX(sourceMap,uv-vec2(0.,r.y*3.)).rgb);
  // Use the same uniform binding in both backends.
  pixel=vec4(sum,step(0.,screen.x));
}
