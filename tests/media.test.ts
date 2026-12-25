import { test, expect } from 'bun:test'
import { inspectMovie, describe } from '../src/mp4'
import { pq, highlights, shadows, brightness } from '../src/signal'
import { scenes } from '../src/data'

test('PQ reference codes (full range, 10 bits)', () => {
  expect([0, 100, 203, 1000, 4000, 10000].map((n) => Math.round(1023 * pq(n)))).toEqual([
    0, 520, 594, 769, 923, 1023,
  ])
})
test('AVIF stills and patterns carry 10-bit, BT.2020, ST 2084, full-range headers', async () => {
  const assets = [
    ...scenes.map((s) => 'scenes/' + s.id),
    ...[...new Set([...highlights, ...shadows, ...brightness])].map((n) => 'patterns/n' + n),
    ...['709', 'p3', '2020', 'ramp8', 'ramp10'].map((s) => 'patterns/' + s),
  ]
  for (const f of assets) {
    const bytes = Buffer.from(
      await Bun.file('public/' + f + '.avif')
        .slice(0, 2048)
        .arrayBuffer(),
    )
    expect(bytes.includes('ftypavif')).toBe(true)
    const pos = bytes.indexOf('nclx') + 4
    expect([...bytes.subarray(pos, pos + 7)]).toEqual([0, 9, 0, 16, 0, 9, 128])
    const pix = bytes.indexOf('pixi') + 9
    expect([...bytes.subarray(pix, pix + 3)]).toEqual([10, 10, 10])
  }
})
test('the two HEVC sources share the same 4K PQ base format, only one signals Dolby Vision', async () => {
  const read = (suffix: string) => inspectMovie(Bun.file('public/media/luma-' + suffix + '.mp4'))
  const dolby = await read('dv81')
  const hdr = await read('hdr10')
  const av1 = await read('av1')
  expect(hdr).toEqual({ codec: 'hvc1', width: 3840, height: 2160, primaries: 9, transfer: 16, depth: 10 })
  expect(dolby).toEqual({ ...hdr!, dv: { profile: 8, compatibility: 1, level: 6, rpu: true } })
  expect(describe(dolby!)).toContain('Dolby Vision P8.1 L6')
  expect(av1).toEqual({ codec: 'av01', width: 1920, height: 1080, primaries: 9, transfer: 16, depth: 10 })
})
test('local file probe stops on malformed atom sizes', async () => {
  for (const b of [
    [],
    [0, 0, 0, 4, 109, 111, 111, 118],
    [0, 0, 0, 1, 109, 100, 97, 116],
    [0, 0, 0, 40, 109, 111, 111, 118],
  ]) {
    expect(await inspectMovie(new Blob([new Uint8Array(b)]))).toBeUndefined()
  }
})
