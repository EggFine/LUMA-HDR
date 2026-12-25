import { expect, test } from 'bun:test'
import { Direction, frameBytes } from '../src/live/direction'
import { worlds } from '../src/live/score'

// The show alternates one black hold and one ignition per cut. Test the
// frame loop separately from driver-specific presentation and readback.
for (const hz of [24, 60, 144]) {
  test('continuous tour at ' + hz + ' Hz', () => {
    const cue = new Direction()
    const data = new Float32Array(frameBytes / 4)
    let cuts = 0,
      flashes = 0
    for (let next = 0; next <= worlds.length; next++) {
      if (next > 0) cue.choose(next, true)
      let black = 0,
        bright = 0,
        arrived = false
      for (let n = 0; n < hz * 4; n++) {
        const result = cue.advance(1 / hz, 1, true)
        if (result.changed) cuts++
        if (result.struck) flashes++
        const hidden = cue.write(data, 1)
        if (cue.dark) {
          black++
          if (!hidden || data[55] !== 0 || data[58] !== 0) throw Error('light leak')
        }
        if (result.struck) arrived = true
        if (arrived) bright = Math.max(bright, data[55])
      }
      expect(black).toBeGreaterThanOrEqual(Math.floor(0.17 * hz))
      expect(black).toBeLessThan(0.55 * hz)
      expect(bright).toBeGreaterThan(0.6)
      expect(cue.current).toBe(next % worlds.length)
      expect(data[54]).toBe(1)
      expect(cue.busy).toBe(false)
    }
    expect(cuts).toBe(worlds.length)
    expect(flashes).toBe(worlds.length + 1)
  })
}
test('last request wins without cutting to an uncompiled scene', () => {
  const cue = new Direction()
  cue.choose(4)
  for (let i = 0; i < 150; i++) cue.advance(1 / 60, 1, false)
  expect(cue.current).toBe(0)
  cue.choose(-1)
  for (let i = 0; i < 60; i++) cue.advance(1 / 60, 1, true)
  expect(cue.current).toBe(worlds.length - 1)
})
test('zero impact disables flares and camera kicks, including on replay', () => {
  const cue = new Direction()
  const data = new Float32Array(frameBytes / 4)
  let fires = 0
  for (let i = 0; i < 390; i++) {
    if (i === 150) cue.choose(0)
    if (cue.advance(1 / 60, 0, true).struck) fires++
    cue.write(data, 0)
    if (data[18] !== 0 || data[55] !== 0 || data[56] !== 0) throw Error('kick in gentle mode')
  }
  expect(fires).toBe(2)
})
