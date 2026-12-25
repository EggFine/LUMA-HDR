import { worlds } from './score'

/** Size of the std140 Frame block shared by the three rendering backends. */
export const frameBytes = 15 * 16

// Indexed by shader id. These are wall-clock seconds, independent of the
// simulation clock, so changing particle speed never turns a cue into a strobe.
type Beat = {
  close: number
  black: number
  rise: number
  spread: number
  decay: number
  power: number
  trim: number
}
function beat(
  close: number,
  black: number,
  rise: number,
  spread: number,
  decay: number,
  power: number,
  trim: number,
): Beat {
  return { close, black, rise, spread, decay, power, trim }
}
const beats = [
  beat(0.88, 0.31, 0.065, 0.78, 0.44, 1.15, 0.98), // aperture to photon orbit
  beat(1.05, 0.18, 0.135, 1.24, 0.85, 0.84, 0.88), // moon to curtain
  beat(0.62, 0.28, 0.066, 0.69, 0.46, 1.13, 0.83), // launch
  beat(0.94, 0.25, 0.102, 1.07, 0.67, 0.94, 0.76), // refracted edge
  beat(0.96, 0.46, 0.069, 0.77, 0.52, 1.29, 0.92), // first shell
  beat(0.98, 0.23, 0.086, 1.05, 0.66, 0.98, 0.86), // ink jet
  beat(0.86, 0.38, 0.076, 0.91, 0.49, 1.28, 0.83), // limb ignition
  beat(0.73, 0.36, 0.055, 0.66, 0.35, 1.23, 0.84), // return stroke
  beat(0.71, 0.21, 0.074, 0.82, 0.47, 1.05, 0.83), // vanishing point
  beat(1.06, 0.34, 0.158, 1.34, 0.91, 0.82, 0.78), // bioluminescence
  beat(0.81, 0.22, 0.081, 0.92, 0.53, 1.08, 0.95), // mirrored iris
  beat(0.96, 0.28, 0.117, 1.22, 0.78, 1.02, 0.89), // sunrise
]
const clamp = (a: number) => Math.min(1, Math.max(0, a))
const smooth = (a: number) => clamp(a) ** 2 * (3 - 2 * clamp(a))

export const lightRise = (id: number) => beats[id].rise

// Shared visual timeline. See cueTime() in frame.glsl.
export const crestTime = (id: number) => 6.6 + 1.44 * Math.sin(id * 2.27)

export class Direction {
  current = 0
  target = 0
  private origin = 0
  private closing = 0
  private closingTime = 0
  private mark = -0.43
  private cooldown = 0
  private runningCut = false
  private gentle = false
  get index() {
    return worlds[this.current].id
  }
  get dark() {
    return this.mark <= 0
  }
  get busy() {
    return this.runningCut || this.mark < beats[this.index].spread
  }
  get changing() {
    return this.runningCut
  }
  choose(next: number, automatic = false) {
    this.target = ((next % worlds.length) + worlds.length) % worlds.length
    if (this.runningCut) return
    this.runningCut = true
    this.closing = 0
    this.closingTime = beats[this.index].close * (automatic ? 1 : 0.72)
  }
  advance(dt: number, strength: number, ready: boolean, presentationAge?: number) {
    this.gentle = strength === 0
    this.cooldown = Math.max(0, this.cooldown - dt)
    let changed = false
    if (this.runningCut && ready) {
      this.closing = Math.min(1, this.closing + dt / this.closingTime)
      if (this.closing >= 1) {
        this.runningCut = false
        this.origin = this.current
        this.current = this.target
        this.closing = 0
        this.mark = -Math.max(this.gentle ? 0.05 : beats[this.index].black, this.cooldown)
        changed = true
      }
    }
    const last = this.mark
    if (!changed) {
      // While armed, advance against the estimated DAC position at scan-out.
      // The GPU and the sub hit now share a deadline even when a frame is dropped.
      const locked = presentationAge !== undefined && !this.runningCut
      this.mark = locked ? Math.max(this.mark, presentationAge) : this.mark + dt
    }
    const struck = last <= 0 && this.mark > 0 && !this.runningCut
    if (struck) this.cooldown = 1.45
    return { changed, struck }
  }
  write(u: Float32Array, strength: number) {
    const b = beats[this.index]
    const t = Math.max(0, this.mark)
    const rise = this.gentle ? 0.46 : b.rise
    const front = clamp(t / b.spread)
    const flare = smooth(t / rise) * Math.exp(-Math.max(0, t - rise) / b.decay) * b.power * strength
    const out = this.closing
    const id = this.index
    const from = this.runningCut ? id : worlds[this.origin].id
    const to = this.runningCut ? worlds[this.target].id : id
    u[18] = strength * (0.38 * out * out + 0.085 * flare)
    u.set([this.runningCut ? out * 0.5 : 0.5 + front * 0.5, from, to, this.gentle ? 1 : 0], 48)
    u.set([this.mark, out, front, flare], 52)
    u.set([strength, b.trim, smooth(t / rise), smooth((out - 0.08) / 0.92)], 56)
    return this.mark < Math.min(0.53, 0.59 * b.spread) || out > 0.035
  }
}
