import { createRenderer, type Renderer } from './renderer'
import { SoundStage } from '../sound/stage'
import { defaultMix, type Mix } from '../sound/rooms'
import { worlds } from './score'
import { Direction, frameBytes } from './direction'

export type Settings = {
  impact: number
  exposure: number
  speed: number
  glow: number
  auto: boolean
  range: 'auto' | 'extended' | 'standard'
  quality: 'auto' | 'native' | 'economy'
  headroom: number
  interval: number
}
export const defaults: Settings = {
  impact: 1,
  exposure: 1,
  speed: 1,
  glow: 0.53,
  auto: true,
  quality: 'auto',
  headroom: 6,
  interval: 14,
  range: 'auto',
}
export type Output = { backend: string; hdr: boolean; ext: boolean }
const bound = (x: number, min = -1, max = 1) => Math.max(min, Math.min(max, x))

export class LiveEngine {
  private renderer?: Renderer
  private data = new Float32Array(frameBytes / 4)
  private clock: number = worlds[0].time
  private travel = this.clock
  private localTime = 0
  private elapsed = 0
  private director = new Direction()
  private get position() {
    return this.director.current
  }
  private get intensity() {
    return this.reduced.matches ? 0 : (this.prefs.impact ?? 1)
  }
  private press = -1
  private aim = [0, 0]
  private orbit = [0, 0]
  private drag = [0, 0]
  private target = [0, 0]
  private impulse = 0
  private last = 0
  private average = 16
  private resample = 0
  private budget = 2_750_000
  private raf = 0
  private destroyed = false
  private dirty = true
  private needsSize = true
  private wave = 0
  private hidden = false
  private audio?: SoundStage
  private firstSound = true
  private mix = defaultMix
  private onAudioError: () => void
  private audible = false
  private media = matchMedia('(dynamic-range: high)')
  private reduced = matchMedia('(prefers-reduced-motion: reduce)')
  private resizeObserver = new ResizeObserver(() => {
    this.needsSize = true
    this.invalidate()
  })
  private paint = 0
  paused = false
  editing = false
  private prefs: Settings
  private host: HTMLDivElement
  private notify: (n: number) => void
  private status: (state: Output) => void
  private progress: (fraction: number) => void

  constructor(
    host: HTMLDivElement,
    settings: Settings,
    notify: (n: number) => void,
    status: (state: Output) => void,
    progress: (v: number) => void,
    audioError: () => void,
  ) {
    this.host = host
    this.prefs = settings
    this.notify = notify
    this.status = status
    this.progress = progress
    this.onAudioError = () => {
      this.audible = false
      this.audio?.silence()
      audioError()
    }
    this.resizeObserver.observe(host)
    this.clearActions()
    document.addEventListener('visibilitychange', this.visibility)
    host.addEventListener('contentvisibilityautostatechange', this.visibility)
    this.media.addEventListener('change', this.output)
    void this.setup(0)
  }

  private async setup(level: number) {
    this.renderer?.dispose()
    this.renderer = undefined
    let next: Renderer
    try {
      if (level >= 2) {
        const { particles2D } = await import('./particles2d')
        next = particles2D()
      } else {
        next = await createRenderer(() => {
          if (!this.destroyed) void this.setup(level + 1)
        }, level === 1)
      }
    } catch (error) {
      console.warn(error)
      if (level < 2 && !this.destroyed) void this.setup(2)
      return
    }
    if (this.destroyed) {
      next.dispose()
      return
    }
    this.renderer = next
    this.host.parentElement?.setAttribute('data-curtain', '')
    next.canvas.setAttribute('aria-hidden', 'true')
    this.host.replaceChildren(next.canvas)
    this.needsSize = true
    this.last = 0
    this.output()
  }
  private output = () => {
    if (this.renderer)
      this.status({
        backend: this.renderer.backend,
        hdr: this.renderer.hdr && this.media.matches,
        ext: this.renderer.hdr,
      })
    this.invalidate()
  }
  configure(settings: Settings) {
    if (this.prefs.quality !== settings.quality) this.needsSize = true
    if (settings.auto !== this.prefs.auto || settings.interval !== this.prefs.interval) this.elapsed = 0
    this.prefs = settings
    this.audio?.configure(this.mix, this.intensity)
    this.invalidate()
  }
  private visibility = (e: Event) => {
    if ('skipped' in e) this.hidden = Boolean(e.skipped)
    if (document.hidden || this.hidden) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.last = 0
      this.press = -1
      this.data[8] = 0
      this.audio?.silence()
    } else {
      if (this.audible && !this.paused) this.resumeSound()
      this.invalidate()
    }
  }
  private invalidate() {
    this.dirty = true
    if (!this.raf && !this.destroyed && !document.hidden && !this.hidden)
      this.raf = requestAnimationFrame(this.loop)
  }
  private resize() {
    const width = Math.max(1, this.host.clientWidth),
      height = Math.max(1, this.host.clientHeight)
    const native = devicePixelRatio || 1
    const budget =
      this.prefs.quality === 'auto' ? this.budget : this.prefs.quality === 'economy' ? 800000 : 9_000_000
    const scale = Math.min(native, Math.sqrt(budget / width / height), 7680 / width, 7680 / height)
    const w = Math.max(1, Math.round(width * scale)),
      h = Math.max(1, Math.round(height * scale))
    const c = this.renderer!.canvas
    if (c.width !== w || c.height !== h || this.data[0] === 0) this.renderer!.resize(w, h)
    this.data[0] = w
    this.data[1] = h
    this.needsSize = false
    this.resample = 0
  }
  private clearActions() {
    this.press = -1
    this.data[8] = 0
    this.data[9] = 100
    this.data[10] = 0
    for (let i = 0; i < 6; i++) this.data.set([0, 0, 100, 0], 20 + i * 4)
  }
  select(idx: number, automatic = false) {
    this.elapsed = 0
    this.director.choose(idx, automatic)
    this.invalidate()
    if (this.audible && !this.paused) {
      this.audio?.prepare(worlds[this.director.target].id)
      this.audio?.leave()
    }
  }
  skip(step: number) {
    this.select(this.director.target + step)
  }
  replay() {
    if (!this.director.busy) this.select(this.position)
  }
  setPlaying(play: boolean) {
    this.paused = !play
    this.last = 0
    if (!play) this.audio?.silence()
    else if (this.audible) this.resumeSound()
    this.invalidate()
  }
  configureMix(mix: Mix) {
    this.mix = mix
    this.audio?.configure(mix, this.intensity)
  }
  private resumeSound() {
    const stage = this.audio
    if (!stage || this.destroyed || document.hidden || this.hidden || this.paused) return
    void stage
      .enable(worlds[this.director.target].id)
      .then((enabled) => {
        if (!enabled || !this.audible || this.destroyed) return
        if (this.firstSound) {
          this.firstSound = false
          if (!this.director.changing) this.select(this.position)
        }
        this.invalidate()
      })
      .catch(() => {
        if (!this.destroyed) this.onAudioError()
      })
  }
  sound(state: boolean) {
    if (state && !this.audio) this.audio = new SoundStage(this.mix, this.onAudioError)
    this.audible = state
    if (state) this.resumeSound()
    else this.audio?.silence()
  }
  pointer(x: number, y: number) {
    const box = this.host.getBoundingClientRect()
    const u = (x - box.left) / box.width - 0.5,
      v = 0.5 - (y - box.top) / box.height
    this.aim = [(u * box.width) / box.height, v]
    this.paint = 1
    const holding = this.press >= 0
    this.target = [
      bound(this.orbit[0] + (holding ? (u - this.drag[0]) * 3.16 : u * 0.68)),
      bound(this.orbit[1] + (holding ? (v - this.drag[1]) * 3.25 : v * 0.62)),
    ]
    if (holding) this.elapsed = Math.min(this.elapsed, this.prefs.interval * 0.52)
    if (this.paused && holding) this.invalidate()
  }
  down(x: number, y: number) {
    this.pointer(x, y)
    this.drag = [(this.aim[0] * this.host.clientHeight) / this.host.clientWidth, this.aim[1]]
    this.orbit = [this.data[4], this.data[5]]
    this.press = performance.now()
    this.invalidate()
  }
  release(cancel = false) {
    if (this.press < 0) return
    const power = 0.65 + Math.min((performance.now() - this.press) * 0.001, 1.1)
    this.press = -1
    this.orbit = [this.target[0] * 0.7, this.target[1] * 0.7]
    if (cancel) return
    this.data[9] = 0
    this.data[10] = power
    this.data.set(this.aim, 16)
    const id = worlds[this.position].id
    const y = id === 4 ? bound(this.aim[1], -0.11, 0.38) : this.aim[1]
    this.data.set([this.aim[0], y, 0, power + 0.4], 20 + 4 * (this.wave++ % 6))
    // Give even short taps time to develop before a cut.
    this.elapsed = Math.min(this.elapsed, this.prefs.interval - 3.6)
    this.impulse = power
    if (this.audible && !this.paused && !this.director.dark)
      this.audio?.release((this.aim[0] * 2 * this.host.clientHeight) / this.host.clientWidth, power)
    this.invalidate()
  }
  private loop = (now: number) => {
    this.raf = 0
    if (!this.renderer || this.destroyed || this.hidden || document.hidden) return
    const dt = this.last ? bound((now - this.last) * 0.001, 0, 0.07) : 0.016
    this.last = now
    const data = this.data,
      settings = this.prefs
    const resized = this.needsSize
    if (resized) this.resize()
    if (!this.paused) {
      // Adjust only after sustained pressure. Avoid reallocating targets during transitions.
      this.average += (dt * 1000 - this.average) * 0.045
      this.resample += dt
      if (
        this.resample > 2.6 &&
        settings.quality === 'auto' &&
        !this.director.busy &&
        worlds[this.position].id !== 5
      ) {
        const current = data[0] * data[1]
        const next =
          this.average > 24
            ? Math.max(340000, Math.min(current, this.budget) * 0.71)
            : this.average < 17.9 && this.budget < 4_000_000
              ? Math.min(4_000_000, this.budget * 1.22)
              : this.budget
        this.resample = 0
        if (Math.abs(next - this.budget) > 10000) {
          this.budget = next
          this.needsSize = true
        }
      }
      if (!this.editing && this.press < 0 && !this.director.changing && !this.director.dark) {
        this.elapsed += dt
        if (settings.auto && this.elapsed > settings.interval) this.select(this.position + 1, true)
      }
    }
    const directing = this.director.busy
    const nextId = worlds[this.director.target].id
    const ready =
      (this.renderer.ready?.(nextId) ?? true) &&
      (!this.director.changing || this.audio?.ready(nextId) !== false)
    const presented = this.audible && !this.paused ? this.audio?.presentation(this.average) : undefined
    const { changed, struck } = this.director.advance(
      this.paused && !directing ? 0 : dt,
      this.intensity,
      ready,
      presented,
    )
    if (struck && this.director.index === 7) this.clock = 3.25
    if (struck && this.director.index === 4) {
      this.data.set([0, 0.112, 0, 1.58], 20)
      this.wave = 1
    }
    if (changed) {
      this.notify(this.position)
      this.clock = worlds[this.position].time
      this.localTime = 0
      this.impulse = 0
      this.paint = 0
      this.travel = this.clock
      this.orbit = [0, 0]
      this.target = [0, 0]
      this.data[4] = this.data[5] = 0
      this.clearActions()
    }
    if (!this.paused || this.dirty || directing) {
      this.dirty = false
      const step = this.paused ? 0 : dt * settings.speed
      const charge = this.press < 0 ? 0 : Math.min(1, (now - this.press) / 1050)
      const ease = 1 - Math.exp(-dt * 6.6)
      data[8] += (Math.max(0, charge) - data[8]) * ease
      data[9] += step
      this.impulse *= Math.exp(-step * 2.24)
      this.clock += step * (1 + 0.58 * data[8] + this.impulse * 0.82)
      this.travel += step * (1 + data[8] * 4.5 + this.impulse * 2.8)
      data[2] = this.clock
      this.localTime += step
      data[3] = this.localTime
      for (let i = 0; i < 2; i++) {
        data[4 + i] += (this.target[i] - data[4 + i]) * (this.paused ? 1 : ease)
        data[44 + i] = bound((this.aim[i] - data[6 + i]) * 8.8, -2, 2)
        data[6 + i] += (this.aim[i] - data[6 + i]) * (this.paused ? 1 : ease * 1.4)
      }
      // Seed the feedback buffer even when switching into the ink scene while paused.
      data[46] = step || (directing || resized ? 0.018 : 0)
      data[47] = this.paint
      this.paint *= Math.exp(-dt * 3.5)
      for (let i = 0; i < 6; i++) data[22 + i * 4] += step
      const id = worlds[this.position].id
      data[11] = id
      const hdr =
        this.renderer.hdr &&
        (settings.range === 'extended' || (settings.range !== 'standard' && this.media.matches))
      data.set([settings.exposure, settings.glow, hdr ? settings.headroom : 1, this.renderer.hdr ? 1 : 0], 12)
      const conceal = this.director.write(data, this.intensity)
      const show = this.host.parentElement
      if (show && show.hasAttribute('data-curtain') !== conceal) show.toggleAttribute('data-curtain', conceal)
      data[19] = this.travel
      if (this.audible && !this.paused)
        this.audio?.frame(data, changed, this.director.changing, this.intensity)
      this.renderer.draw(data)
      this.progress(settings.auto ? this.elapsed / settings.interval : 0)
    }
    if (!this.paused || this.director.busy) this.raf = requestAnimationFrame(this.loop)
  }
  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    this.media.removeEventListener('change', this.output)
    document.removeEventListener('visibilitychange', this.visibility)
    this.host.removeEventListener('contentvisibilityautostatechange', this.visibility)
    this.audio?.close()
    this.renderer?.dispose()
    this.host.replaceChildren()
  }
}
