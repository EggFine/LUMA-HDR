import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { GlslFrontend, initSync, ShaderStage } from 'web-naga'
import type { Plugin } from 'vite'

// Compile the same math to both targets at build time. No shader compiler is shipped to the GPU client.
export function optics(): Plugin {
  let front: GlslFrontend
  return {
    name: 'luma-shaders',
    enforce: 'pre',
    load(id) {
      if (!id.endsWith('?optics')) return
      if (!front) {
        initSync({ module: readFileSync(resolve('node_modules/web-naga/web_naga_bg.wasm')) })
        front = GlslFrontend.new()
      }
      const path = id.split('?')[0]
      const vertex = path.endsWith('.vert')
      const read = (p: string): string => {
        this.addWatchFile(p)
        return readFileSync(p, 'utf8').replace(/#include "([^"]+)"/g, (_, dep) =>
          read(resolve(dirname(p), dep)),
        )
      }
      const text = read(path)
      const uniforms = Array.from(text.matchAll(/^#image (\w+)/gm), (m) => m[1])
      const src = text.replace(/^#image .+$/gm, '')
      const block = src.includes('uniform Frame')
      const shared = block ? 'layout(std140, set=0, binding=0) uniform Frame' : 'uniform Frame'
      const preamble =
        '#version 450\n' +
        (uniforms.length ? 'layout(set=0,binding=1) uniform sampler linearSample;\n' : '') +
        uniforms
          .map((n, i) => 'layout(set=0,binding=' + (i + 2) + ') uniform texture2D ' + n + ';')
          .join('\n') +
        '\n#define TEX(x,uv) textureLod(sampler2D(x,linearSample),uv,0.)\n#define GPU 1\n'
      let wgsl: string
      try {
        const module = front.parse(
          preamble + src.replace('uniform Frame', shared),
          vertex ? ShaderStage.Vertex : ShaderStage.Fragment,
        )
        wgsl = module.to_wgsl()
        module.free()
      } catch (error) {
        throw new Error(path + ' GPU shader conversion failed\n' + String(error))
      }
      const glsl =
        '#version 300 es\nprecision highp float;\nprecision highp int;\n' +
        uniforms.map((n) => 'uniform highp sampler2D ' + n + ';').join('\n') +
        '\n#define TEX(x,uv) textureLod(x,uv,0.)\n' +
        src
          .replace('uniform Frame', 'layout(std140) uniform Frame')
          .replaceAll('gl_VertexIndex', 'gl_VertexID')
          .replaceAll('gl_InstanceIndex', 'gl_InstanceID')
          .replace(vertex ? /layout\(location=\d\) out/g : /layout\(location=\d\) in/g, vertex ? 'out' : 'in')
      return 'export default ' + JSON.stringify({ wgsl, glsl, uniforms })
    },
  }
}
