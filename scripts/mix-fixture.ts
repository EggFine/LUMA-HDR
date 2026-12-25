import { Library } from '../src/sound/library'
import { defaultMix } from '../src/sound/rooms'
import { Mixer, Space } from '../src/sound/mixer'
import { lightRise } from '../src/live/direction'
import { frameBytes } from '../src/live/direction'
import { effects } from '../src/live/score'

export async function mixdown(id: number) {
  const rate = 48000,
    total = 11
  const ctx = new OfflineAudioContext(2, rate * total, rate)
  const material = await new Library(ctx).load(id)
  const start = 0.41
  const track = new Space(new Mixer(ctx, defaultMix), id, material, defaultMix, start)
  track.start(1)
  const data = new Float32Array(frameBytes / 4)
  // Run the real graph at a series of audio-time checkpoints, including
  // interaction, second movement and tail. Do not write to a physical sink.
  for (let i = 1; i < total * 10; i++) {
    const at = i / 10
    void ctx.suspend(at).then(() => {
      const t = at - start
      data[2] = t + (id === 7 ? 3.25 : effects[id].time)
      data[19] = data[2]
      data[4] = 0.5 * Math.sin(t)
      data[8] = t > 3.3 && t < 4.2 ? 0.62 : 0
      data[52] = t
      data[53] = Math.max(0, (at - 10.2) / 0.7)
      track.frame(data, ctx.currentTime)
      if (i === 46) track.release(0.39, 0.85)
      void ctx.resume()
    })
  }
  const output = await ctx.startRendering()
  const a = output.getChannelData(0),
    b = output.getChannelData(1)
  const rms = (lo: number, hi: number, fn: (i: number) => number) => {
    let sum = 0,
      n = 0
    for (let i = Math.round(lo * rate); i < Math.round(hi * rate); i++) {
      n++
      sum += fn(i) ** 2
    }
    return Math.sqrt(sum / n)
  }
  const peakTime = start + lightRise(id)
  let peak = 0
  const bytes = new Int16Array(a.length * 2)
  for (let i = 0; i < a.length; i++) {
    peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]))
    bytes[i * 2] = Math.round(32767 * a[i])
    bytes[i * 2 + 1] = Math.round(32767 * b[i])
  }
  const energy = (x: number, y: number) => rms(x, y, (i) => (a[i] + b[i]) * 0.5)
  const stats = {
    peak,
    silence: energy(0, start - 0.01),
    attack: energy(peakTime - 0.03, peakTime + 0.1),
    body: energy(2.15, 3.55),
    stereo: rms(2.15, 3.55, (i) => a[i] - b[i]),
    offset: material.offset,
  }
  const packed = new Uint8Array(bytes.buffer)
  let binary = ''
  for (let i = 0; i < packed.length; i += 8192) binary += String.fromCharCode(...packed.subarray(i, i + 8192))
  return { stats, pcm: btoa(binary) }
}
