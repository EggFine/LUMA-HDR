import { test, expect } from 'bun:test'
import { rooms } from '../src/sound/rooms'
import { pressureWave, softCeiling, estimatedPlayout } from '../src/sound/dsp'
import { sceneEvents, type Cue } from '../src/sound/events'
import { lightRise, crestTime } from '../src/live/direction'
import { effects } from '../src/live/score'

test('each visual has its own bed, with a matching impact layer', async () => {
  expect(rooms).toHaveLength(effects.length)
  expect(new Set(rooms.map((r) => r.bed)).size).toBe(rooms.length)
  for (const room of rooms) {
    for (const name of [room.bed, room.accent]) {
      const asset = Bun.file('src/sound/beds/' + name + '.mp3')
      expect(asset.size).toBeGreaterThan(18_000)
    }
    expect(room.bass[1]).toBeLessThan(55)
  }
})
for (const rate of [44100, 48000, 96000])
  test('bass peak matches the flash to one sample at ' + rate + ' Hz', () => {
    for (const [id, room] of rooms.entries()) {
      for (const rise of [lightRise(id), 0.23]) {
        const a = pressureWave(rate, room.bass, rise)
        let pk = 0
        for (let i = 0; i < a.length; i++) if (Math.abs(a[i]) > Math.abs(a[pk])) pk = i
        expect(Math.abs(a[0])).toBeLessThan(0.000001)
        expect(Math.abs(a[a.length - 1])).toBeLessThan(0.000001)
        expect(Math.abs(pk / rate - rise)).toBeLessThanOrEqual(1 / rate)
        expect(a[pk]).toBeCloseTo(1, 5)
      }
    }
  })
test('master curve is linear for soft signals and contains overs', () => {
  const curve = softCeiling()
  expect(curve[8192]).toBe(0)
  expect(curve[9216]).toBeCloseTo(0.5, 5)
  expect(Math.max(...curve)).toBeLessThan(0.92)
  expect(Math.min(...curve)).toBeGreaterThan(-0.92)
})
test('project device presentation time, including a latency fallback', () => {
  const device = {
    currentTime: 10,
    baseLatency: 0.01,
    outputLatency: 0.14,
    getOutputTimestamp: () => ({ performanceTime: 1990, contextTime: 9.87 }),
  }
  expect(estimatedPlayout(device, 2000, 0.016)).toBeCloseTo(9.896)
  const missing = { ...device, getOutputTimestamp: () => ({ performanceTime: 0, contextTime: 0 }) }
  expect(estimatedPlayout(missing, 2000, 0.016)).toBeCloseTo(9.866)
})
test('one thunder cue across a frame drop, no false strike on a paused clock', () => {
  const heard: Cue[] = []
  const collect = (cue: Cue) => heard.push(cue)
  sceneEvents(7, 6.43, 6.61, 2.9, 3.05, 1, collect)
  sceneEvents(7, 6.61, 6.61, 3.05, 3.05, 1, collect)
  sceneEvents(7, 6.61, 6.66, 3.05, 3.1, 1, collect)
  expect(heard).toHaveLength(1)
  expect(heard[0].kind).toBe('thunder')
})
test('seven fireworks break in an expanding fan at any user speed', () => {
  for (const speed of [0.2, 1, 2.5]) {
    const cues: Cue[] = []
    for (let tick = -20; tick <= 47; tick++) {
      const t = crestTime(4) + tick / 60
      sceneEvents(4, (t - 1 / 60) * speed, t * speed, t - 1 / 60, t, 1, (c) => {
        if (c.kind === 'fan') cues.push(c)
      })
    }
    expect(cues.map((c) => c.pan)).toEqual([0, -0.24, 0.24, -0.48, 0.48, -0.72, 0.72])
  }
})
