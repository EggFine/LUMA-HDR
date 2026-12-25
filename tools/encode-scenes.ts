// Re-encode original scene masters and mathematical patterns, never needed at runtime.
// Requires Bun and FFmpeg (libaom, libwebp). All source values are display-referred.
import { mkdirSync } from 'node:fs'
import { pq, highlights, shadows, brightness } from '../src/signal'
mkdirSync('public/patterns', { recursive: true })
type RGB = [number, number, number]

function execute(args: string[], stdin?: Uint8Array) {
  const result = Bun.spawnSync(args, { stdin, maxBuffer: 40_000_000 })
  if (result.exitCode !== 0) throw Error(result.stderr.toString())
  return result.stdout
}
const ff = ['ffmpeg', '-y', '-v', 'error']
function encode(name: string, w: number, h: number, pqFrames: Uint16Array, quality = 0) {
  execute(
    [
      ...ff,
      '-f',
      'rawvideo',
      '-s',
      w + 'x' + h,
      '-pix_fmt',
      'yuv444p10le',
      '-color_range',
      'pc',
      '-i',
      'pipe:0',
      '-vf',
      'setparams=range=full:color_primaries=bt2020:color_trc=smpte2084:colorspace=bt2020nc',
      '-frames:v',
      '1',
      '-color_primaries',
      'bt2020',
      '-color_trc',
      'smpte2084',
      '-colorspace',
      'bt2020nc',
      '-color_range',
      'pc',
      '-c:v',
      'libaom-av1',
      '-cpu-used',
      '6',
      '-row-mt',
      '1',
      '-threads',
      '8',
      '-tiles',
      w > 512 ? '2x1' : '1x1',
      '-still-picture',
      '1',
      '-crf',
      String(quality),
      'public/' + name + '.avif',
    ],
    new Uint8Array(pqFrames.buffer),
  )
}
function yuv(out: Uint16Array, i: number, r: number, g: number, b: number) {
  const n = out.length / 3
  const y = 0.2627 * r + 0.678 * g + 0.0593 * b
  out[i] = Math.round(y * 1023)
  out[i + n] = Math.round(512 + (1023 * (b - y)) / 1.8814)
  out[i + 2 * n] = Math.round(512 + (1023 * (r - y)) / 1.4746)
}
function linear(c: number) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const lin = Float64Array.from({ length: 256 }, (_, i) => linear(i / 255))
const values = Float64Array.from({ length: 256001 }, (_, i) => pq(i / 256))
function encodeScene(name: string) {
  const file = 'public/scenes/' + name + '.webp'
  const [w, h] = execute([
    'ffprobe',
    '-v',
    'error',
    '-show_entries',
    'stream=width,height',
    '-of',
    'csv=p=0',
    file,
  ])
    .toString()
    .trim()
    .split(',')
    .map(Number)
  const rgb = execute([...ff, '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'])
  const out = new Uint16Array(w * h * 3),
    sdr = new Uint8ClampedArray(w * h * 3)
  for (let i = 0; i < w * h; i++) {
    // Treat the synthetic artwork as a P3/D65 creative grade. Expand highlights, preserving hue.
    const r = lin[rgb[i * 3]],
      g = lin[rgb[i * 3 + 1]],
      b = lin[rgb[i * 3 + 2]]
    const m = Math.max(r, g, b),
      y = 0.22897 * r + 0.69174 * g + 0.07929 * b
    const k = 175 + 825 * (0.38 * m + 0.62 * y) ** 3
    yuv(
      out,
      i,
      values[Math.round((0.753833 * r + 0.198597 * g + 0.04757 * b) * k * 256)],
      values[Math.round((0.045744 * r + 0.941777 * g + 0.012479 * b) * k * 256)],
      values[Math.max(0, Math.round((-0.00121 * r + 0.017602 * g + 0.983608 * b) * k * 256))],
    )
    // Separate sRGB comparison master. Rational shoulder, 100 nit reference.
    const roll = k / (203 + 0.9 * m * k)
    for (let j = 0; j < 3; j++) {
      const l = lin[rgb[i * 3 + j]] * roll
      sdr[3 * i + j] = 255 * (l < 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)
    }
  }
  encode('scenes/' + name, w, h, out, 14)
  execute(
    [
      ...ff,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      w + 'x' + h,
      '-i',
      'pipe:0',
      '-c:v',
      'libwebp',
      '-quality',
      '94',
      'public/scenes/' + name + '-ref.webp',
    ],
    new Uint8Array(sdr.buffer),
  )
  console.log(name, w, h)
}
function pattern(name: string, w: number, h: number, at: (x: number, y: number) => RGB) {
  const out = new Uint16Array(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) yuv(out, y * w + x, ...at(x, y))
  encode('patterns/' + name, w, h, out)
}
function gray(v: number): RGB {
  return [v, v, v]
}
if (!process.argv.includes('--scenes')) {
  for (const v of new Set([...highlights, ...shadows, ...brightness]))
    pattern('n' + v, 64, 32, () => gray(pq(v)))
  for (const bits of [8, 10])
    pattern('ramp' + bits, 4096, 32, (x) => {
      const levels = 2 ** bits - 1
      return gray(Math.round((x / 4095) * pq(1000) * levels) / levels)
    })
  for (const space of ['709', 'p3', '2020']) {
    pattern(space, 600, 32, (x) => {
      const [r, g, b] = [
        [1, 0, 0],
        [1, 1, 0],
        [0, 1, 0],
        [0, 1, 1],
        [0, 0, 1],
        [1, 0, 1],
      ][Math.floor(x / 100)]
      const channels =
        space === '709'
          ? [
              0.627404 * r + 0.329283 * g + 0.043313 * b,
              0.069097 * r + 0.91954 * g + 0.011363 * b,
              0.016391 * r + 0.088013 * g + 0.895596 * b,
            ]
          : space === 'p3'
            ? [
                0.753833 * r + 0.198597 * g + 0.04757 * b,
                0.045744 * r + 0.941777 * g + 0.012479 * b,
                -0.00121 * r + 0.017602 * g + 0.983608 * b,
              ]
            : [r, g, b]
      return channels.map((c) => pq(Math.max(0, c) * 203)) as RGB
    })
  }
}
if (!process.argv.includes('--patterns'))
  for (const name of ['eclipse', 'neon', 'aurora', 'plume', 'abyss']) encodeScene(name)
