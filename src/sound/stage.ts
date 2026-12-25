import { Library, type Materials } from './library'
import type { Mixer, Space } from './mixer'
import { estimatedPlayout } from './dsp'
import { defaultMix, type Mix } from './rooms'

export class SoundStage {
  private ctx = new AudioContext({ latencyHint: 'interactive' })
  private bank = new Library(this.ctx)
  private playback = import('./mixer')
  private mixer?: Mixer
  private voice?: typeof Space
  private room?: Space
  private current = -1
  private target = -1
  private pending?: Materials
  private active = false
  private closed = false
  private mix: Mix
  private suspendTimer = 0
  private generation = 0
  private error: () => void
  private estimated = 0
  private lock = false

  constructor(mix: Mix = defaultMix, error: () => void) {
    this.mix = mix
    this.error = error
  }

  configure(mix: Mix, intensity: number) {
    this.mix = mix
    this.mixer?.volume(mix.volume)
    this.room?.controls(mix, intensity)
  }

  async enable(id: number) {
    const token = ++this.generation
    clearTimeout(this.suspendTimer)
    const [, mat, module] = await Promise.all([this.ctx.resume(), this.bank.load(id), this.playback])
    if (this.closed || token !== this.generation) return false
    this.mixer ??= new module.Mixer(this.ctx, this.mix)
    this.voice = module.Space
    this.active = true
    this.target = id
    this.pending = mat
    return true
  }

  prepare(id: number) {
    if (this.closed || !this.active || this.target === id) return
    this.pending = undefined
    this.target = id
    const token = this.generation
    void this.bank
      .load(id)
      .then((mat) => {
        if (this.active && this.generation === token && this.target === id) this.pending = mat
      })
      .catch(() => {
        if (this.active && this.generation === token && this.target === id) this.error()
      })
  }
  ready(id: number) {
    if (!this.active) return true
    this.prepare(id)
    return !!this.pending
  }
  // Project into the playback device's sample clock one display interval ahead.
  // The screen's event age and the scheduled bass transient share one zero.
  presentation(frameMs: number) {
    if (!this.active || this.ctx.state !== 'running') return undefined
    this.estimated = estimatedPlayout(this.ctx, performance.now(), frameMs / 1000)
    if (!this.room || !this.lock) return undefined
    const age = this.estimated - this.room.zero
    if (age > 1.6) this.lock = false
    return age
  }

  frame(data: Float32Array, changed: boolean, changing: boolean, intensity: number) {
    if (!this.active || this.closed || this.ctx.state !== 'running' || !this.voice || !this.mixer) return
    const id = data[11],
      age = data[52]
    if (changed || this.current !== id || !this.room) {
      if (changing) return
      this.prepare(id)
      if (!this.pending) return
      this.room?.stop()
      this.lock = age < 0
      const at = this.estimated - age
      const safe = this.ctx.currentTime + 0.018 - this.mix.offset * 0.001
      const zero = age < 0 ? Math.max(safe, at) : at
      this.room = new this.voice(this.mixer, id, this.pending, this.mix, zero)
      this.room.start(intensity, Math.max(0, age))
      this.current = id
    }
    this.room.frame(data, this.estimated)
  }

  leave() {
    if (this.active) this.room?.leave()
  }
  release(x: number, power: number) {
    if (this.active) this.room?.release(x, power)
  }

  silence() {
    this.generation++
    this.active = false
    this.lock = false
    this.room?.stop()
    this.room = undefined
    clearTimeout(this.suspendTimer)
    this.suspendTimer = window.setTimeout(() => {
      if (!this.closed && !this.active && this.ctx.state === 'running') void this.ctx.suspend()
    }, 65)
  }
  close() {
    this.closed = true
    this.generation++
    clearTimeout(this.suspendTimer)
    this.room?.stop()
    void this.ctx.close()
  }
}
