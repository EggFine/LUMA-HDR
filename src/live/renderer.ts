import triangle from './glsl/tri.vert?optics'
import downsample from './glsl/blur.frag?optics'
import display from './glsl/display.frag?optics'
import motes from './glsl/motes.vert?optics'
import particle from './glsl/motes.frag?optics'
import solar from './glsl/solar.frag?optics'
import { effects, order } from './score'
import { frameBytes as bufferSize } from './direction'

type Shader = typeof triangle
const layers = 7
const counts = effects.map((s) => s.count)
export interface Renderer {
  readonly canvas: HTMLCanvasElement
  readonly backend: string
  readonly hdr: boolean
  ready?(scene:number):boolean
  resize(width: number, height: number): void
  draw(data: Float32Array): void
  dispose(): void
}

function randomField() {
  const pixels = new Uint8Array(256 * 256 * 4)
  let x = 271828
  for (let i = 0; i < pixels.length; i++) {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    pixels[i] = x & 255
  }
  return pixels
}

async function webGPU(lost: () => void): Promise<Renderer> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) throw Error('WebGPU unavailable')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('webgpu')
  if (!ctx) throw Error('No WebGPU canvas')
  const device = await adapter.requestDevice()
  let alive = true
  const format = 'rgba16float'
  try {
    ctx.configure({
      device,
      format,
      colorSpace: 'display-p3',
      alphaMode: 'opaque',
      toneMapping: { mode: 'extended' },
    })
    const hdr = ctx.getConfiguration?.()?.toneMapping?.mode === 'extended'
    const constants = device.createBuffer({
      size: bufferSize,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    })
    const field = device.createTexture({
      size: [256, 256],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    })
    device.queue.writeTexture({ texture: field }, randomField(), { bytesPerRow: 1024 }, [256, 256])
    const sampler = (mode: GPUAddressMode) =>
      device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear',
        addressModeU: mode,
        addressModeV: mode,
      })
    const repeat = sampler('repeat'),
      clamp = sampler('clamp-to-edge')
    const module = (s: Shader) => device.createShaderModule({ code: s.wgsl })
    const fullscreen = module(triangle)
    const sum: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one', operation: 'add' }
    const create = async (frag: Shader, sprites = false) => {
      const vertex = sprites ? module(motes) : fullscreen
      const fragment = module(frag)
      return device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module: vertex, entryPoint: 'main' },
        fragment: {
          module: fragment,
          entryPoint: 'main',
          targets: [{ format, blend: sprites ? { color: sum, alpha: sum } : undefined }],
        },
      })
    }
    const [first, blur, finish, add] = await Promise.all([
      create(solar),
      create(downsample),
      create(display),
      create(particle, true),
    ])
    function bind(pipeline: GPURenderPipeline, textures: GPUTexture[], tiles = false) {
      const entries: GPUBindGroupEntry[] = [{ binding: 0, resource: { buffer: constants } }]
      if (textures.length) {
        entries.push({ binding: 1, resource: tiles ? repeat : clamp })
        textures.forEach((t, i) => entries.push({ binding: 2 + i, resource: t.createView() }))
      }
      return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries })
    }
    const fullScene = (pipeline: GPURenderPipeline) => ({ pipeline, group: bind(pipeline, [field], true) })
    const scenes = new Map<number, ReturnType<typeof fullScene>>([[order[0], fullScene(first)]])
    const spriteData = bind(add, [])
    let paint: GPURenderPipeline, shade: GPURenderPipeline
    let ink: GPUTexture[] = []
    let inkIndex = 0
    const clearInk = () => {
      ink.forEach((t) => t.destroy())
      ink = []
    }
    let buffers: GPUTexture[] = []
    let blurGroups: GPUBindGroup[] = []
    let final: GPUBindGroup
    let stopped = false
    const fail = () => {
      if (alive && !stopped) {
        stopped = true
        lost()
      }
    }
    device.lost.then(fail)
    device.addEventListener('uncapturederror', (e) => {
      if (alive) {
        console.warn(e.error.message)
        fail()
      }
    })
    // First light as soon as the first world compiles, warm up other worlds in the background.
    void (async () => {
      const { worlds, transport, pigment } = await import('./shaders')
      for (const i of order.slice(1)) {
        if (!alive) break
        const scene = worlds[i]
        if (!scene) {
          ;[paint, shade] = await Promise.all([create(transport), create(pigment)])
        } else {
          const pipeline = await create(scene)
          if (alive) scenes.set(i, fullScene(pipeline))
        }
      }
    })().catch((e) => {
      if (alive) {
        console.warn(e)
        fail()
      }
    })
    return {
      canvas,
      backend: 'WebGPU',
      hdr,
      ready(scene){return scene===5?!!paint:scenes.has(scene)},
      resize(w, h) {
        clearInk()
        buffers.forEach((t) => t.destroy())
        canvas.width = w
        canvas.height = h
        buffers = Array.from({ length: layers }, (_, i) =>
          device.createTexture({
            size: [Math.max(1, w >> i), Math.max(1, h >> i)],
            format,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
          }),
        )
        blurGroups = buffers.slice(0, -1).map((t) => bind(blur, [t]))
        final = bind(finish, buffers)
      },
      draw(data) {
        const scene = data[11]
        const pass = scenes.get(scene)
        if ((scene === 5 ? !paint : !pass) || stopped) return
        device.queue.writeBuffer(constants, 0, data.buffer as ArrayBuffer, data.byteOffset, bufferSize)
        const encoder = device.createCommandEncoder()
        const start = (texture: GPUTexture) =>
          encoder.beginRenderPass({
            colorAttachments: [
              { view: texture.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] },
            ],
          })
        const run = (e: GPURenderPassEncoder, p: GPURenderPipeline, b: GPUBindGroup, n = 0) => {
          e.setPipeline(p)
          e.setBindGroup(0, b)
          if (n) e.draw(6, n)
          else e.draw(3)
        }
        if (pass) {
          if (ink.length) clearInk()
          const composite = start(buffers[0])
          run(composite, pass.pipeline, pass.group)
          if (counts[scene]) run(composite, add, spriteData, counts[scene])
          composite.end()
        } else {
          if (!ink.length) {
            const s = Math.min(1, Math.sqrt(2_000_000 / (canvas.width * canvas.height)))
            ink = [0, 1].map(() =>
              device.createTexture({
                size: [Math.max(1, Math.round(canvas.width * s)), Math.max(1, Math.round(canvas.height * s))],
                format,
                usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
              }),
            )
          }
          const history = ink[inkIndex]
          inkIndex ^= 1
          const paintPass = start(ink[inkIndex])
          run(paintPass, paint, bind(paint, [field, history], true))
          paintPass.end()
          const shadePass = start(buffers[0])
          run(shadePass, shade, bind(shade, [ink[inkIndex]]))
          shadePass.end()
        }
        for (let i = 1; i < layers; i++) {
          const e = start(buffers[i])
          run(e, blur, blurGroups[i - 1])
          e.end()
        }
        const out = start(ctx.getCurrentTexture())
        run(out, finish, final)
        out.end()
        device.queue.submit([encoder.finish()])
      },
      dispose() {
        alive = false
        ctx.unconfigure()
        device.destroy()
      },
    }
  } catch (error) {
    alive = false
    device.destroy()
    throw error
  }
}

async function webGL(lost: () => void): Promise<Renderer | null> {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null
  const high = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
  function compile(shader: Shader, stage: number) {
    const s = gl!.createShader(stage)!
    gl!.shaderSource(s, shader.glsl)
    gl!.compileShader(s)
    if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS))
      throw Error(gl!.getShaderInfoLog(s) ?? 'WebGL compile error')
    return s
  }
  const pipe = (frag: Shader, sprites = false) => {
    const v = compile(sprites ? motes : triangle, gl.VERTEX_SHADER),
      f = compile(frag, gl.FRAGMENT_SHADER)
    const p = gl.createProgram()!
    gl.attachShader(p, v)
    gl.attachShader(p, f)
    gl.linkProgram(p)
    gl.deleteShader(v)
    gl.deleteShader(f)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) ?? 'Link error')
    gl.useProgram(p)
    gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'Frame'), 0)
    frag.uniforms.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(p, name), i))
    return p
  }
  const { worlds, transport, pigment } = await import('./shaders')
  const scenes = worlds.map((s) => (s ? pipe(s) : null))
  const add = pipe(particle, true),
    blur = pipe(downsample),
    finish = pipe(display)
  const paint = pipe(transport),
    shade = pipe(pigment)
  const uniform = gl.createBuffer()
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, uniform)
  gl.bufferData(gl.UNIFORM_BUFFER, bufferSize, gl.DYNAMIC_DRAW)
  const texture = (w: number, h: number, pixels?: Uint8Array) => {
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      pixels || !high ? gl.RGBA8 : gl.RGBA16F,
      w,
      h,
      0,
      gl.RGBA,
      pixels || !high ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT,
      pixels ?? null,
    )
    for (const edge of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, edge, pixels ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    for (const filter of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
    return tex
  }
  const random = texture(256, 256, randomField())
  let images: WebGLTexture[] = [],
    targets: WebGLFramebuffer[] = []
  let inkIndex = 0
  let resetInk = true
  const bind = (t: WebGLTexture, i: number) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, t)
  }
  const draw = (program: WebGLProgram, level: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets[level] ?? null)
    gl.viewport(
      0,
      0,
      Math.max(1, canvas.width >> Math.max(0, level)),
      Math.max(1, canvas.height >> Math.max(0, level)),
    )
    gl.useProgram(program)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  canvas.addEventListener('webglcontextlost', lost)
  return {
    canvas,
    backend: 'WebGL 2',
    hdr: false,
    resize(w, h) {
      canvas.width = w
      canvas.height = h
      images.forEach((t) => gl.deleteTexture(t))
      targets.forEach((t) => gl.deleteFramebuffer(t))
      resetInk = true
      images = Array.from({ length: layers + 2 }, (_, i) =>
        texture(Math.max(1, w >> (i < layers ? i : 0)), Math.max(1, h >> (i < layers ? i : 0))),
      )
      targets = images.map((t) => {
        const f = gl.createFramebuffer()!
        gl.bindFramebuffer(gl.FRAMEBUFFER, f)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
        return f
      })
    },
    draw(data) {
      gl.bindBuffer(gl.UNIFORM_BUFFER, uniform)
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data)
      bind(random, 0)
      const scene = data[11]
      if (scene === 5) {
        if (resetInk) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, targets[layers + inkIndex])
          gl.clear(gl.COLOR_BUFFER_BIT)
          resetInk = false
        }
        bind(images[layers + inkIndex], 1)
        inkIndex ^= 1
        gl.bindFramebuffer(gl.FRAMEBUFFER, targets[layers + inkIndex])
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.useProgram(paint)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        bind(images[layers + inkIndex], 0)
        draw(shade, 0)
      } else {
        resetInk = true
        draw(scenes[scene]!, 0)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.useProgram(add)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, counts[scene])
        gl.disable(gl.BLEND)
      }
      for (let i = 1; i < layers; i++) {
        bind(images[i - 1], 0)
        draw(blur, i)
      }
      images.slice(0, layers).forEach(bind)
      draw(finish, -1)
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lost)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}

export async function createRenderer(lost: () => void, compat = false): Promise<Renderer> {
  if (!compat && navigator.gpu) {
    try {
      return await webGPU(lost)
    } catch (e) {
      console.warn('Using WebGL 2', e)
    }
  }
  return (await webGL(lost)) ?? (await import('./particles2d')).particles2D()
}
