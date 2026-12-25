import { lightRise, crestTime } from '../live/direction'
import { rooms, type Mix } from './rooms'
import { clamp, softCeiling } from './dsp'
import type { Materials } from './library'
import { sceneEvents, beatPhase, type Cue } from './events'

const gain = (ctx: BaseAudioContext, value: number) => {
  const node = ctx.createGain()
  node.gain.value = value
  return node
}
const tone = (ctx: BaseAudioContext, type: BiquadFilterType, frequency: number, q = 0.65) => {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = frequency
  f.Q.value = q
  return f
}
const move = (p: AudioParam, v: number, t: number, smooth = 0.047) => p.setTargetAtTime(v, t, smooth)
const ease = (x: number) => clamp(x, 0, 1) ** 2 * (3 - 2 * clamp(x, 0, 1))

// Fixed latency-free output ceiling. Bass remains in the centre, and
// never enters either the binaural renderer or the reverberation tail.
export class Mixer {
  readonly input: GainNode
  private master: GainNode
  constructor(
    readonly ctx: BaseAudioContext,
    mix: Mix,
  ) {
    this.input = gain(ctx, 0.25)
    this.master = gain(ctx, mix.volume)
    const ceiling = ctx.createWaveShaper()
    ceiling.curve = softCeiling()
    this.input.connect(this.master).connect(ceiling).connect(ctx.destination)
  }
  volume(value: number) {
    move(this.master.gain, value, this.ctx.currentTime, 0.025)
  }
}

export class Space {
  private ctx: BaseAudioContext
  private room
  private bus: GainNode
  private sub: GainNode
  private direct: GainNode
  private field: GainNode
  private fx: GainNode
  private decay: GainNode
  private orbit: PannerNode
  private breeze: BiquadFilterNode
  private filter: BiquadFilterNode
  private near: GainNode
  private bed: AudioBufferSourceNode
  private convolver: ConvolverNode
  private voices = new Set<AudioBufferSourceNode>()
  private last = -1
  private previousT = -1
  private travel = -1
  private previousAge = -1
  private close = 0
  private stopped = false
  private crest = 0
  private readonly id: number
  readonly zero: number
  private readonly material: Materials
  private gainFactor = 1
  private offset: number

  constructor(output: Mixer, id: number, mat: Materials, mix: Mix, zero: number) {
    const c = output.ctx,
      r = rooms[id]
    this.id = id
    this.material = mat
    this.ctx = c
    this.room = r
    this.zero = zero
    this.offset = mix.offset / 1000
    this.bus = gain(c, 1)
    this.bus.connect(output.input)
    this.direct = gain(c, 1)
    this.direct.connect(this.bus)
    this.sub = gain(c, mix.weight)
    this.sub.connect(this.bus)
    this.field = gain(c, 0)
    this.field.connect(this.direct)
    this.decay = gain(c, r.space[3] * mix.space)
    this.fx = gain(c, 1)
    this.convolver = c.createConvolver()
    this.convolver.normalize = false
    this.convolver.buffer = mat.room
    this.fx
      .connect(tone(c, 'highpass', 140))
      .connect(this.convolver)
      .connect(this.decay)
      .connect(this.bus)
    this.field.connect(gain(c, 0.41)).connect(this.fx)
    this.filter = tone(c, 'lowpass', Math.min(15900, r.space[2] * 2.15))
    this.bed = this.source(mat.bed, true)
    this.bed.connect(this.filter).connect(this.field)
    // A separate, band-limited moving object leaves the diffuse stereo bed intact.
    this.orbit = c.createPanner()
    this.orbit.panningModel = 'HRTF'
    this.orbit.distanceModel = 'inverse'
    this.orbit.refDistance = 1
    this.orbit.rolloffFactor = 0.72
    this.orbit.positionZ.value = -1
    this.breeze = tone(c, 'bandpass', r.space[2] * 0.4, 1.85)
    this.near = gain(c, 0.58)
    this.bed.connect(this.breeze).connect(this.near).connect(this.orbit).connect(this.field)
  }
  private source(buffer: AudioBuffer, loop = false) {
    const s = this.ctx.createBufferSource()
    s.buffer = buffer
    s.loop = loop
    this.voices.add(s)
    s.onended = () => {
      s.disconnect()
      this.voices.delete(s)
    }
    return s
  }
  private point(x: number) {
    const pan = this.ctx.createStereoPanner()
    pan.pan.value = clamp(x, -0.97, 0.97)
    pan.connect(this.direct)
    pan.connect(this.fx)
    return pan
  }
  private low(at: number, amount: number, variant: 'opening' | 'crest' | 'echo') {
    const s = this.source(variant === 'crest' ? this.material.crest : this.material.sub)
    const level = gain(this.ctx, amount * this.room.bass[3])
    if (variant === 'echo') s.playbackRate.value = 1.54
    s.connect(level).connect(this.sub)
    s.start(at)
  }
  private accent(at: number, amount: number, x: number, speed = 1, duration = 2.65, wide = false, skip = 0) {
    if (amount < 0.001 || this.voices.size >= 32) return
    const { strike, offset } = this.material
    const c = this.ctx
    const s = this.source(strike),
      level = gain(c, 0),
      p = this.point(x)
    const rate = clamp(this.room.rate * speed, 0.36, 2.25)
    const length = Math.max(0.04, Math.min(duration, (strike.duration - offset - skip) / rate - 0.004))
    s.playbackRate.value = rate
    const filter = tone(c, 'lowpass', Math.min(15800, 2500 + this.room.space[2] * 1.55))
    level.gain.setValueAtTime(0, at)
    level.gain.linearRampToValueAtTime(this.room.detail * amount, at + (skip ? 0.017 : 0.002))
    level.gain.setValueAtTime(this.room.detail * amount, at + length * 0.5)
    level.gain.linearRampToValueAtTime(0, at + length)
    if (wide) {
      p.pan.setValueAtTime(clamp(x, -0.9, 0.9), at)
      p.pan.linearRampToValueAtTime(clamp(-x, -0.9, 0.9), at + length * 0.67)
      s.playbackRate.setValueAtTime(rate * 1.13, at)
      s.playbackRate.linearRampToValueAtTime(rate * 0.87, at + length * 0.72)
    }
    s.connect(filter).connect(level).connect(p)
    s.start(at, offset + skip)
    s.stop(at + length + 0.01)
  }
  // A moving fragment taken from this scene's own recording.
  private trail(at: number, x: number, to: number, amount: number, length: number, brightness: number) {
    if (this.voices.size >= 30) return
    const { bed } = this.material
    const s = this.source(bed, true),
      g = gain(this.ctx, 0),
      p = this.point(x)
    const f = tone(this.ctx, 'bandpass', brightness, 0.94)
    const mid = at + length * 0.43,
      end = at + length
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(amount, mid)
    g.gain.exponentialRampToValueAtTime(0.0001, end)
    p.pan.setValueAtTime(clamp(x, -1, 1), at)
    p.pan.linearRampToValueAtTime(clamp(to, -1, 1), at + length * 0.76)
    s.playbackRate.setValueAtTime(0.79, at)
    s.playbackRate.linearRampToValueAtTime(1.47, mid)
    s.playbackRate.linearRampToValueAtTime(0.58, end)
    f.frequency.setValueAtTime(brightness * 0.51, at)
    f.frequency.exponentialRampToValueAtTime(Math.min(14000, brightness * 1.8), mid)
    f.frequency.exponentialRampToValueAtTime(brightness * 0.24, end)
    s.connect(f).connect(g).connect(p)
    s.start(at, (0.21 + at * 0.13) % bed.duration)
    s.stop(end + 0.01)
  }
  start(intensity: number, joinAge = 0) {
    const c = this.ctx,
      r = this.room,
      id = this.id
    this.gainFactor = intensity
    const onset = this.zero + this.offset
    const at = Math.max(c.currentTime + 0.003, onset)
    this.bed.start(at, (0.38 + id * 0.71 + Math.max(0, joinAge)) % this.material.bed.duration)
    const level = this.field.gain
    level.setValueAtTime(0, at)
    const join = joinAge > 0
    if (!join && intensity > 0) {
      // The pressure wave is precomputed to crest at exactly lightRise(id).
      this.low(at, 0.75 * intensity, 'opening')
      const x = [-0.22, -0.48, 0.04, -0.19, 0, 0.05, 0.34, 0.03, 0.06, 0.065, 0, 0.27][id]
      this.accent(at, 1.08 * intensity, x, 1, 3.35, false, id === 1 ? 0.22 : id === 11 ? 0.35 : 0)
      this.trail(at + lightRise(id), -x, x + 0.14, 0.51 * intensity, 1.47, r.space[2] * 0.46)
    }
    // The rumble gets the entire first attack. Restore ambience into the decay.
    level.linearRampToValueAtTime(r.bedLevel * (join ? 1 : 0.17), at + (join ? 0.14 : 0.19))
    level.linearRampToValueAtTime(r.bedLevel, at + (join ? 0.19 : 1.18))
    this.crest = crestTime(id)
    while (this.crest < joinAge) this.crest += 14.5
  }
  controls(mix: Mix, intensity: number) {
    this.gainFactor = intensity
    const now = this.ctx.currentTime
    this.offset = mix.offset / 1000
    move(this.sub.gain, mix.weight, now)
    move(this.decay.gain, this.room.space[3] * mix.space, now)
  }
  private event(cue: Cue, when: number) {
    const at = Math.max(this.ctx.currentTime + 0.003, when)
    const { kind, pan } = cue
    const energy = cue.force * (0.45 + 0.55 * this.gainFactor)
    if (kind === 'arch' || kind === 'grass') {
      this.trail(
        at,
        -pan,
        pan,
        energy * (kind === 'arch' ? 2.1 : 1.2),
        kind === 'arch' ? 0.32 : 1.4,
        kind === 'arch' ? 1240 : 3650,
      )
    } else if (kind === 'facet') {
      this.trail(at, pan, -pan * 0.41, energy * 0.74, 0.94, this.id === 10 ? 1120 : 5800)
      this.accent(at, energy * 0.48, pan, 0.86 + Math.abs(pan) * 0.72, 0.52, false, 0.23 + 0.28 * (1 + pan))
    } else if (kind === 'flyby' || kind === 'light') {
      this.trail(at, -pan, pan, energy * 1.2, 1.16, this.room.space[2] * 0.46)
      if (kind === 'flyby') this.accent(at, energy * 0.53, -pan, 1.63, 1.33, true, 0.17)
      else this.accent(at, energy * 0.58, -pan, 1.7, 0.85, true, 0.19)
    } else if (kind === 'jet' || kind === 'pulse') {
      this.trail(at, -pan, pan, energy * 1.68, 1.52, kind === 'pulse' ? 470 : 240)
      this.accent(at, energy * 0.28, pan, 1.36 + 0.41 * pan, 0.99, false, 0.33 + 0.28 * pan)
    } else {
      const fan = kind === 'fan'
      this.low(at, energy * (fan ? 0.18 : 0.33), 'echo')
      this.accent(at, energy * (fan ? 0.62 : 0.95), pan, 0.94 + 0.21 * pan, kind === 'thunder' ? 2.65 : 1.47)
    }
  }
  release(x: number, energy: number) {
    if (this.stopped || this.voices.size > 25) return
    const at = Math.max(this.ctx.currentTime + 0.004, this.ctx.currentTime + this.offset)
    const isShot = this.id === 4 || this.id === 7
    const pan = clamp(x, -0.91, 0.91)
    this.low(at, (isShot ? 0.27 : 0.17) * energy, 'echo')
    this.accent(
      at,
      (isShot ? 0.77 : 0.39) * energy,
      pan,
      1.15 - 0.18 * energy + 0.16 * pan,
      isShot ? 2.1 : 1.27,
      false,
      isShot ? 0 : 0.14 + 0.27 * Math.abs(pan),
    )
    if (!isShot) this.trail(at, pan, -pan * 0.33, 0.4 * energy, 0.84, this.room.space[2] * 0.49)
  }
  leave() {
    if (this.stopped) return
    this.trail(this.ctx.currentTime + 0.003, 0.87, -0.38, 0.5, 0.55, this.room.space[2] * 0.33)
  }
  frame(data: Float32Array, at: number) {
    if (this.stopped) return
    const c = this.ctx,
      t = c.currentTime,
      id = this.id,
      r = this.room,
      age = data[52],
      close = data[53]
    const previous = this.previousAge
    const travel = id === 8 || id === 2 || id === 10
    const time = travel ? data[19] : data[2]
    const last = travel ? this.travel : this.previousT
    this.previousT = data[2]
    this.previousAge = age
    this.travel = data[19]
    if (close > 0) {
      if (close > this.close) {
        move(this.bus.gain, 1 - ease((close - 0.12) / 0.76), t, 0.012)
        this.close = close
      }
      return
    }
    if (age < 0) return
    if (last >= 0 && previous >= 0)
      sceneEvents(id, last, time, previous, age, this.gainFactor, (cue) => this.event(cue, at + this.offset))
    const phase = beatPhase(id, age)
    if (age >= this.crest - 0.3) {
      const start = Math.max(t + 0.004, at + this.crest - age + this.offset)
      if (age < this.crest + 0.13 && this.gainFactor > 0) {
        const energy = this.gainFactor
        this.low(start, 0.57 * energy, 'crest')
        const skip = [0.23, 0.31, 0.17, 0.04, 0.07, 0.25, 0.09, 0.16, 0.1, 0.34, 0.17, 0.31][id]
        this.accent(
          start + 0.015,
          0.67 * energy,
          0.46 * Math.sin(time),
          0.82,
          2.25,
          id === 2 || id === 8,
          skip,
        )
        this.trail(start, -0.88, 0.79, energy * 0.74, 1.29, r.space[2] * 0.57)
      }
      this.crest += 14.5
    }
    if (t - this.last < 0.025) return
    this.last = t
    const pressure = ease((phase + 2) / 1.78) * (1 - ease((phase + 0.17) / 0.4)) * this.gainFactor
    const charge = data[8]
    const arc = time * r.space[4] + id * 1.04
    const motion = clamp(Math.hypot(data[44], data[45]), 0, 1)
    const detail = charge * 0.85 + motion * 0.28
    const gaze = clamp(data[4] + data[6] * data[47] * 1.5, -1, 1)
    this.orbit.positionX.setTargetAtTime(1.62 * Math.sin(arc) + gaze * 2.4, t, 0.07)
    this.orbit.positionY.setTargetAtTime(0.67 * Math.cos(arc * 0.62) + data[5], t, 0.082)
    this.orbit.positionZ.setTargetAtTime(-0.77 + 1.71 * Math.cos(arc), t, 0.082)
    move(this.filter.frequency, clamp(r.space[2] * (2.15 + detail - 1.9 * pressure), 280, 18900), t, 0.07)
    move(this.near.gain, 0.54 + 0.4 * Math.sin(0.91 * arc) + detail * 1.92, t)
    move(
      this.breeze.frequency,
      clamp(r.space[2] * (0.34 + 0.22 * Math.cos(arc * 0.85) + charge * 0.74), 123, 12900),
      t,
    )
    this.bed.playbackRate.setTargetAtTime(
      1 + 0.022 * Math.sin(arc * 0.36) + charge * (travel ? 0.61 : 0.15),
      t,
      0.087,
    )
    if (age > 1.23) move(this.field.gain, r.bedLevel * (1 - 0.73 * pressure + 0.17 * charge), t, 0.082)
  }
  stop() {
    if (this.stopped) return
    this.stopped = true
    const t = this.ctx.currentTime
    this.bus.gain.cancelScheduledValues(t)
    this.bus.gain.setTargetAtTime(0, t, 0.004)
    for (const voice of this.voices) voice.stop(t + 0.029)
    // Release IR history and any scheduled late transients, including while suspended.
    setTimeout(() => {
      this.bus.disconnect()
      this.convolver.disconnect()
      this.convolver.buffer = null
    }, 80)
  }
}
