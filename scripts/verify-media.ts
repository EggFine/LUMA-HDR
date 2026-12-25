// Optional offline verification. No dependency on the renderer or the original RPU file.
import assert from 'node:assert/strict'
import { brightness, highlights, shadows, pq } from '../src/signal'

function run(...cmd: string[]) {
  const p = Bun.spawnSync(cmd, { maxBuffer: 16 * 1024 * 1024 })
  if (p.exitCode !== 0) throw Error(p.stderr.toString())
  return p.stdout
}
const values = new Set([...brightness, ...highlights, ...shadows])
for (const nits of values) {
  const buf = run(
    'ffmpeg',
    '-v',
    'error',
    '-i',
    'public/patterns/n' + nits + '.avif',
    '-pix_fmt',
    'yuv444p10le',
    '-f',
    'rawvideo',
    'pipe:1',
  )
  assert.equal(buf.length, 64 * 32 * 6)
  for (let i = 0; i < buf.length; i += 2)
    assert.equal(buf.readUInt16LE(i), i < 64 * 32 * 2 ? Math.round(1023 * pq(nits)) : 512)
}
console.log('Verified full-range PQ and neutral chroma on ' + values.size + ' patches')
const file = (id: string) => 'public/media/luma-' + id + '.mp4'
for (const name of ['dv81', 'hdr10', 'av1']) {
  const data = JSON.parse(
    run(
      'ffprobe',
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_streams',
      '-of',
      'json',
      file(name),
    ).toString(),
  ).streams[0]
  assert.equal(data.avg_frame_rate, '24/1')
  assert.equal(Number(data.nb_frames), 360)
  assert.equal(data.pix_fmt, 'yuv420p10le')
  assert.equal(data.color_transfer, 'smpte2084')
  assert.equal(data.color_primaries, 'bt2020')
  assert.equal(data.color_space, 'bt2020nc')
  console.log(name, data.width, data.height, data.duration)
}
const info = run(
  'ffprobe',
  '-v',
  'error',
  '-select_streams',
  'v:0',
  '-show_frames',
  '-show_entries',
  'frame_side_data=side_data_type',
  '-of',
  'compact',
  file('dv81'),
).toString()
assert.equal(info.match(/side_data_type=Dolby Vision RPU Data/g)?.length, 360)
console.log('Verified DV metadata on every frame')
const frames = (id: string) =>
  run('ffmpeg', '-v', 'error', '-i', file(id), '-an', '-f', 'framemd5', 'pipe:1')
    .toString()
    .split(/\r?\n/)
    .filter((l) => l.startsWith('0,'))
const hdr = frames('hdr10')
assert.equal(hdr.length, 360)
assert.deepEqual(frames('dv81'), hdr)
console.log('All 360 decoded HEVC base frames and timestamps match')
