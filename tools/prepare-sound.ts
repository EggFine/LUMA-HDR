// Optional, for use with the private 13s/48kHz Sound WAV masters.
// The runtime crossfades decoded PCM to avoid encoder padding at loop seams.
import { mkdirSync } from 'node:fs'
const filterHz = {
  rift: 43,
  ice: 100,
  warp: 75,
  prism: 210,
  harbor: 90,
  ink: 110,
  sun: 63,
  storm: 76,
  city: 51,
  jelly: 38,
  hall: 68,
  meadow: 102,
}
mkdirSync('src/sound/beds', { recursive: true })
const ff = (args: string[], stdin?: Uint8Array) => {
  const r = Bun.spawnSync(['ffmpeg', '-v', 'error', '-y', ...args], { stdin, maxBuffer: 10_000_000 })
  if (r.exitCode !== 0) throw Error(r.stderr.toString())
  return r.stdout
}
const impactHz = { blast: 68, bolt: 80, shell: 100, glass: 125, bubble: 70, engine: 72 }
for (const [name, cut] of Object.entries({ ...filterHz, ...impactHz })) {
  if (process.argv.includes('--hits') && !(name in impactHz)) continue
  const long = name === 'engine' || name === 'bubble'
  const bytes = ff([
    '-i',
    '.work/sound/' + name + (long ? '2' : '') + '.wav',
    '-af',
    'highpass=f=' + cut + ',lowpass=f=16200',
    '-ac',
    '2',
    '-ar',
    '48000',
    '-f',
    'f32le',
    'pipe:1',
  ])
  const a = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
  const rms = Math.sqrt(a.reduce((sum, v) => sum + v * v, 0) / a.length)
  let peak = 0,
    sum = 0
  const gain =
    name in impactHz
      ? Math.min(0.123 / rms, 1.55 / a.reduce((m, x) => Math.max(m, Math.abs(x)), 0.000001))
      : 0.118 / Math.max(0.00001, rms)
  for (let i = 0; i < a.length; i++) {
    a[i] = 0.78 * Math.tanh((a[i] * gain) / 0.78)
    peak = Math.max(peak, Math.abs(a[i]))
    sum += a[i] ** 2
  }
  const path = 'src/sound/beds/' + name + '.mp3'
  ff(
    [
      '-ar',
      '48000',
      '-ac',
      '2',
      '-f',
      'f32le',
      '-i',
      'pipe:0',
      '-c:a',
      'libmp3lame',
      '-q:a',
      '3',
      '-map_metadata',
      '-1',
      path,
    ],
    new Uint8Array(a.buffer),
  )
  const decoded = ff(['-i', path, '-ar', '48000', '-ac', '2', '-f', 's16le', 'pipe:1'])
  if (Math.abs(decoded.length / 192000 - (long ? 6 : name in impactHz ? 4 : 13)) > 0.06)
    throw Error('Unexpected duration: ' + name)
  console.log(
    name,
    ...[rms, Math.sqrt(sum / a.length), peak].map((v) => (20 * Math.log10(v)).toFixed(1)),
    Bun.file(path).size,
  )
}
