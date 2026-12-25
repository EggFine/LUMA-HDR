import type { Room } from './rooms'

const TAU = Math.PI * 2
export function random(seed: number) {
  let state = seed || 117
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

// Phase and envelope both peak at the first visual maximum. Keep all of
// this signal mono, so the fundamental survives downmixing and headphones.
export function pressureWave(rate: number, [start, floor, tail]: Room['bass'], rise: number) {
  const peak = Math.round(rate * rise)
  const crest = peak / rate
  const a = new Float32Array(Math.ceil(rate * tail))
  const tau = 0.024 + 0.12 * rise
  const phase = (t: number) => TAU * (floor * t + (start - floor) * tau * (1 - Math.exp(-t / tau)))
  const offset = Math.PI * 0.5 - phase(crest)
  for (let i = 0; i < a.length; i++) {
    const t = i / rate
    const ph = phase(t) + offset
    const pre = Math.min(1, t / crest)
    const time = Math.max(0, t - crest)
    const attack = Math.min(1, t / 0.0035) ** 1.7 * (0.29 + 0.71 * pre ** 1.55)
    const env = attack * Math.exp((-5.8 * time) / tail) * Math.min(1, (a.length - 1 - i) / (rate * 0.048))
    const upper = 0.2 * Math.exp(-time * 5.2)
    const click = 0.09 * Math.exp(-time * 10)
    const body = (1 - upper - click) * Math.sin(ph) - upper * Math.cos(2 * ph) - click * Math.sin(3 * ph)
    a[i] = body * env
  }
  return a
}

// Build a different stereo impulse response for each space. Sparse early
// arrivals carry scale and direction. A progressively darker diffuse tail
// follows. Per-channel energy normalization, no Web Audio IR auto boost.
export function reflection(ctx: BaseAudioContext, room: Room, id: number) {
  const [first, seconds, bright] = room.space
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.ceil(rate * seconds), rate)
  for (let ch = 0; ch < 2; ch++) {
    const a = buffer.getChannelData(ch)
    const rng = random(0x1fac65 + (id + 1) * 4857 + ch * 11937)
    const start = Math.floor((first * rate * (ch ? 1.13 : 0.97)) / 1000)
    let prev = 0,
      total = 0
    const k = 1 - Math.exp((-TAU * bright) / rate)
    for (let i = start; i < a.length; i++) {
      const f = (i - start) / (a.length - start)
      prev += (rng() * 2 - 1 - prev) * k * (1 - 0.79 * f)
      const y = prev * Math.exp(-7.6 * f) * Math.min(1, f * 14)
      a[i] = y
      total += y * y
    }
    const normalize = 0.71 / Math.sqrt(Math.max(0.01, total))
    for (let i = start; i < a.length; i++) a[i] *= normalize
    for (let tap = 0; tap < 7; tap++) {
      const index =
        start + Math.round(first * 0.001 * rate * (tap * 0.71 + tap * tap * 0.2) * (1 + 0.15 * rng()))
      if (index < a.length) a[index] += (tap % 2 ? -1 : 1) * 0.39 * Math.exp(-tap * 0.32)
    }
  }
  return buffer
}

// Crossfade decoded samples rather than a media element. The overlap is
// rotated to the beginning of the buffer, clear of MP3's start/end padding.
export function closeLoop(ctx: BaseAudioContext, input: AudioBuffer) {
  const sr = ctx.sampleRate
  const margin = Math.round(sr * 0.12)
  const overlap = Math.round(sr * Math.min(1.65, input.duration * 0.15))
  const length = input.length - margin * 2 - overlap
  const loop = ctx.createBuffer(input.numberOfChannels, length, sr)
  for (let ch = 0; ch < input.numberOfChannels; ch++) {
    const raw = input.getChannelData(ch),
      out = loop.getChannelData(ch)
    out.set(raw.subarray(margin, margin + length))
    for (let i = 0; i < overlap; i++) {
      const t = ((i / (overlap - 1)) * Math.PI) / 2
      out[i] = Math.cos(t) * raw[margin + length + i] + Math.sin(t) * out[i]
    }
  }
  return loop
}

// Measure after decoding to account for browser resampling and encoder delay.
export function onset(buffer: AudioBuffer) {
  const block = Math.round(buffer.sampleRate / 1000)
  const data = buffer.getChannelData(0)
  let peak = 0
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]))
  for (let i = 0; i + block < data.length; i += block) {
    let sum = 0
    for (let j = i; j < i + block; j++) sum += data[j] * data[j]
    if (Math.sqrt(sum / block) > peak * 0.067) return Math.max(0, (i - 2 * block) / buffer.sampleRate)
  }
  return 0
}

export function softCeiling() {
  const points = new Float32Array(16385)
  for (let i = 0; i < points.length; i++) {
    const x = (2 * i) / (points.length - 1) - 1
    // The shaper is fed at one-quarter gain. 12 dB of summing headroom.
    const abs = Math.abs(x * 4)
    points[i] = Math.sign(x) * (abs <= 0.68 ? abs : 0.68 + 0.236 * Math.tanh((abs - 0.68) / 0.236))
  }
  return points
}

export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))

export function estimatedPlayout(
  ctx: Pick<AudioContext, 'currentTime' | 'getOutputTimestamp' | 'baseLatency' | 'outputLatency'>,
  nowMs: number,
  frameSeconds: number,
) {
  const stamp = ctx.getOutputTimestamp?.()
  const now = ctx.currentTime
  let dac = now - (ctx.baseLatency || 0) - (ctx.outputLatency || 0)
  if (stamp?.performanceTime && stamp.contextTime !== undefined) {
    const estimate = stamp.contextTime + (nowMs - stamp.performanceTime) * 0.001
    if (Math.abs(nowMs - stamp.performanceTime) < 350 && estimate >= now - 0.65 && estimate <= now + 0.01)
      dac = Math.min(now, estimate)
  }
  return dac + clamp(frameSeconds, 0.004, 0.043)
}
