import { crestTime } from '../live/direction'
import { clamp } from './dsp'

export interface Cue {
  kind: 'thunder' | 'firework' | 'fan' | 'flyby' | 'light' | 'jet' | 'pulse' | 'arch' | 'facet' | 'grass'
  pan: number
  force: number
}
const fract = (v: number) => v - Math.floor(v)

// Mirror h11 and hash3 from frame.glsl with single-precision intermediates.
// The firework origin determines its stereo direction, not its array index.
const f = Math.fround
export function boltPan(seed: number) {
  let v = f(fract(f(seed * f(0.1031))))
  v = f(v * f(v + f(33.33)))
  v = f(v * f(v + v))
  return (fract(v) - 0.5) * 1.32
}
function shellPan(n: number, cycle: number) {
  const seed = f(f(f(n * 109) + f(cycle * f(5.63))) + 43)
  let x = f(fract(f(seed * f(0.1031)))),
    y = f(fract(f(seed * f(0.103)))),
    z = f(fract(f(seed * f(0.0973))))
  const sum = f(f(f(x * f(y + f(33.33))) + f(y * f(x + f(33.33)))) + f(z * f(z + f(33.33))))
  x = f(x + sum)
  y = f(y + sum)
  z = f(z + sum)
  return (fract(f(f(x + y) * z)) - 0.5) * 1.76
}
export const beatPhase = (id: number, age: number) => (Math.max(0, age) % 14.5) - crestTime(id)

// Detect crossings, including when speed changes or a frame is dropped.
// Using the previous and current T avoids a free-running timer drifting off.
export function sceneEvents(
  id: number,
  previous: number,
  now: number,
  before: number,
  age: number,
  impact: number,
  emit: (cue: Cue) => void,
) {
  if (age < 0 || now <= previous || age < before) return
  const last = beatPhase(id, before),
    wave = beatPhase(id, age)
  if (id === 7) {
    const strike = Math.floor(now / 3.25)
    if (age > 0.48 && strike !== Math.floor(previous / 3.25))
      emit({ kind: 'thunder', pan: boltPan(strike + 19), force: 0.78 })
  } else if (id === 4) {
    for (let n = 0; n < 10; n++) {
      const shift = n * 0.46 + 0.12 * Math.sin(n * 23.7)
      const fanStart = 0.18 * Math.abs(n - 3) - 0.07
      if (n < 7 && impact > 0.01 && wave > fanStart - 0.74 && wave < fanStart + 2.65) {
        if (last < fanStart && wave >= fanStart) emit({ kind: 'fan', pan: (n - 3) * 0.24, force: 0.56 })
        continue
      }
      const cycle = Math.floor((now + shift - 0.74) / 4.6)
      if (cycle !== Math.floor((previous + shift - 0.74) / 4.6) && age > 0.22)
        emit({ kind: 'firework', pan: shellPan(n, cycle), force: 0.52 })
    }
  } else if (id === 8) {
    // Same oncoming traffic and gantry distances as city.frag.
    const distance = now * 7.6,
      old = previous * 7.6
    for (const side of [-1, 1]) {
      const speed = side > 0 ? 1.38 : 0.64
      if (
        Math.floor((distance * speed - 14 * side + 3) / 47) !== Math.floor((old * speed - 14 * side + 3) / 47)
      )
        emit({ kind: 'flyby', pan: side * 0.91, force: 0.71 })
    }
    const cross = Math.floor((distance + 4.35) / 6.7)
    if (cross !== Math.floor((old + 4.35) / 6.7))
      emit({ kind: 'arch', pan: cross % 2 ? -0.79 : 0.79, force: 0.24 })
  } else if (id === 2) {
    const period = 1 / 0.26
    const event = Math.floor(now / period)
    if (event !== Math.floor(previous / period) && age > 0.5)
      emit({ kind: 'flyby', pan: event % 2 ? 0.87 : -0.87, force: 0.64 })
  } else if (id === 1) {
    if (Math.floor((now + 0.2) / 4.9) !== Math.floor((previous + 0.2) / 4.9))
      emit({ kind: 'light', pan: 0.58, force: 0.36 })
  } else if (id === 9) {
    if (Math.floor((now * 1.82 + 3) * 0.24) !== Math.floor((previous * 1.82 + 3) * 0.24))
      emit({ kind: 'pulse', pan: 0.31 * Math.sin(now), force: 0.47 })
  } else if (id === 3 || id === 10) {
    const nowPlane = Math.floor(now * (id === 3 ? 0.67 : 0.89))
    if (nowPlane !== Math.floor(previous * (id === 3 ? 0.67 : 0.89)))
      emit({ kind: 'facet', pan: 0.82 * Math.cos(2.399 * nowPlane), force: id === 3 ? 0.48 : 0.74 })
  } else if (id === 11) {
    const edge = Math.floor(now * 0.41)
    if (edge !== Math.floor(previous * 0.41))
      emit({ kind: 'grass', pan: edge % 2 ? 0.89 : -0.89, force: 0.48 })
  } else if (id === 6 || id === 0) {
    const phase = Math.floor((now + 0.8) / 3.71)
    if (phase !== Math.floor((previous + 0.8) / 3.71))
      emit({ kind: 'jet', pan: clamp(Math.cos(phase * 4), -0.86, 0.86), force: 0.44 })
  }
}
