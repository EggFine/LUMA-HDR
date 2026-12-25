// Create matched HDR10 and Profile 8.1 versions of the same 4K motion test.
// Run after render.ts. Expects ffmpeg, ffprobe and dovi_tool (or specify DOVI_TOOL).
import { readFileSync, writeFileSync } from 'node:fs'
import { pq } from '../src/signal'
const tool = process.env.DOVI_TOOL || 'dovi_tool'
function run(...args: string[]) {
  const res = Bun.spawnSync(args, { stderr: 'inherit', stdout: 'inherit' })
  if (res.exitCode !== 0) throw new Error(args[0] + ' failed')
}
const mp4 = 'public/media/luma'
function mux(src: string, name: string, vision = false) {
  const args = [
    'ffmpeg',
    '-v',
    'error',
    '-y',
    '-r',
    '24',
    '-i',
    src,
    '-c:v',
    'copy',
    '-tag:v',
    'hvc1',
    '-video_track_timescale',
    '24000',
  ]
  if (!vision) {
    run(...args, '-movflags', '+faststart', name)
    return
  }
  // Annex B input preserves RPUs, but has no ISOBMFF configuration box.
  // Add dvvC before moving the moov to the front, so chunk offsets stay valid.
  run(...args, '.work/tail.mp4')
  const data = readFileSync('.work/tail.mp4')
  let i = data.lastIndexOf('moov')
  if (i < data.indexOf('mdat') || data.indexOf('dvvC', i) > 0) throw Error('Unexpected container layout')
  const config = Buffer.alloc(32)
  config.writeUInt32BE(32)
  config.write('dvvC', 4)
  config.set([1, 0, 8 << 1, (6 << 3) | 5, 1 << 4], 8) // v1, P8, L6, RPU+BL, HDR10 compatibility
  for (const type of ['moov', 'trak', 'mdia', 'minf', 'stbl', 'stsd', 'hvc1']) {
    i = data.indexOf(type, i)
    if (i < 0) throw Error('Missing ' + type)
    data.writeUInt32BE(data.readUInt32BE(i - 4) + config.length, i - 4)
  }
  const pos = data.indexOf('hvcC', i) - 4
  if (pos < i) throw Error('Missing hvcC')
  const end = pos + data.readUInt32BE(pos)
  writeFileSync('.work/tagged.mp4', Buffer.concat([data.subarray(0, end), config, data.subarray(end)]))
  run(
    'ffmpeg',
    '-v',
    'error',
    '-y',
    '-i',
    '.work/tagged.mp4',
    '-c',
    'copy',
    '-tag:v',
    'hvc1',
    '-strict',
    'unofficial',
    '-movflags',
    '+faststart',
    name,
  )
  const final = readFileSync(name)
  if (final.indexOf('dvvC') < 0 || final.indexOf('dvvC') > final.indexOf('mdat'))
    throw Error('Lost DV configuration')
}
const parts = Array.from({ length: 8 }, (_, i) => '.work/' + i)
const frames = parts.flatMap((file) =>
  readFileSync(file + '.stats', 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((s) => s.split(' ').map(Number)),
)
if (frames.length !== 360 || frames.some((s, i) => s[0] !== i)) throw Error('Render is incomplete.')
const maxCLL = Math.ceil(Math.max(...frames.map((r) => r[1]))),
  maxFALL = Math.ceil(Math.max(...frames.map((r) => r[2])))
const config = {
  cm_version: 'V40',
  profile: '8.1',
  long_play_mode: false,
  level6: {
    max_display_mastering_luminance: 1000,
    min_display_mastering_luminance: 1,
    max_content_light_level: maxCLL,
    max_frame_average_light_level: maxFALL,
  },
  shots: [0, 120, 240].map((start) => {
    const shot = frames.slice(start, start + 120)
    const max_pq = Math.round(4095 * pq(Math.max(...shot.map((v) => v[1]))))
    const avg_pq = Math.round(shot.reduce((s, v) => s + v[3], 0) / shot.length)
    return { start, duration: 120, metadata_blocks: [{ Level1: { min_pq: 0, max_pq, avg_pq } }] }
  }),
}
writeFileSync('tools/rpu.json', JSON.stringify(config, null, 2) + '\n')
run(tool, 'generate', '-j', 'tools/rpu.json', '-o', '.work/rpu.bin')
const src = [
  '-f',
  'rawvideo',
  '-pix_fmt',
  'yuv420p10le',
  '-s:v',
  '3840x2160',
  '-r',
  '24',
  '-color_trc',
  'smpte2084',
  '-color_primaries',
  'bt2020',
  '-colorspace',
  'bt2020nc',
  '-color_range',
  'tv',
  '-i',
  'concat:' + parts.map((p) => p + '.raw').join('|'),
]
const master = 'G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1)'
const params =
  'log-level=warning:keyint=120:min-keyint=120:scenecut=0:bframes=0:vbv-bufsize=24000:vbv-maxrate=24000:repeat-headers=1:aud=1:hdr10=1:hdr10-opt=1:colorprim=9:transfer=16:colormatrix=9:master-display=' +
  master +
  ':max-cll=' +
  maxCLL +
  ',' +
  maxFALL
if (!process.argv.includes('--mux-only')) {
  run(
    'ffmpeg',
    '-v',
    'error',
    '-y',
    ...src,
    '-c:v',
    'libx265',
    '-preset',
    'fast',
    '-x265-params',
    params,
    '-crf',
    '18',
    '.work/luma.hevc',
  )
}
mux('.work/luma.hevc', mp4 + '-hdr10.mp4')
run(tool, 'inject-rpu', '-i', '.work/luma.hevc', '-r', '.work/rpu.bin', '-o', '.work/luma-81.hevc')
mux('.work/luma-81.hevc', mp4 + '-dv81.mp4', true)
if (!process.argv.includes('--mux-only')) {
  const ffmpeg = ['ffmpeg', '-v', 'error', '-y']
  run(
    ...ffmpeg,
    ...src,
    '-vf',
    'scale=1920:1080:flags=lanczos,setparams=range=limited:color_primaries=bt2020:color_trc=smpte2084:colorspace=bt2020nc',
    '-c:v',
    'libaom-av1',
    '-cpu-used',
    '8',
    '-usage',
    'realtime',
    '-row-mt',
    '1',
    '-tiles',
    '2x2',
    '-threads',
    '8',
    '-b:v',
    '6M',
    '-g',
    '120',
    '-movflags',
    '+faststart',
    mp4 + '-av1.mp4',
  )
  run(
    ...ffmpeg,
    ...src.slice(0, -1),
    '.work/6.raw',
    '-vf',
    'select=eq(n\\,20),zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=709,tonemap=tonemap=mobius:desat=0,zscale=t=iec61966-2-1:m=709:r=full:w=1920:h=1080,format=yuvj444p',
    '-frames:v',
    '1',
    '-q:v',
    '2',
    'public/media/poster.jpg',
  )
}
console.log('Mastered', maxCLL, maxFALL)
