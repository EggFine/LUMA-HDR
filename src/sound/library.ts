import { lightRise } from '../live/direction'
import { closeLoop, onset, pressureWave, reflection } from './dsp'
import { rooms } from './rooms'

// Vite emits small on-demand chunks for HTTP, and inlines these same
// resources into LUMA.html. File URLs never need fetch or a local server.
const assets =
  import.meta.env.MODE === 'offline'
    ? import.meta.glob<string>('./beds/*.mp3', { query: '?inline', import: 'default' })
    : import.meta.glob<string>('./beds/*.mp3', { query: '?url', import: 'default' })
export interface Materials {
  bed: AudioBuffer
  strike: AudioBuffer
  offset: number
  room: AudioBuffer
  sub: AudioBuffer
  crest: AudioBuffer
}

export class Library {
  private cache = new Map<number, Promise<Materials>>()
  private clips = new Map<string, Promise<AudioBuffer>>()
  private ctx: BaseAudioContext
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx
  }
  private read(name: string) {
    const key = './beds/' + name + '.mp3'
    const ready = this.clips.get(name)
    if (ready) return ready
    const pending = assets[key]().then(async (uri) => {
      if (!uri.startsWith('data:')) {
        const res = await fetch(uri)
        if (!res.ok) throw Error('Audio asset unavailable: ' + name)
        return this.ctx.decodeAudioData(await res.arrayBuffer())
      }
      const s = atob(uri.slice(uri.indexOf(',') + 1))
      const bytes = new Uint8Array(s.length)
      for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i)
      return this.ctx.decodeAudioData(bytes.buffer)
    })
    this.clips.set(name, pending)
    return pending
  }
  load(id: number) {
    const old = this.cache.get(id)
    if (old) return old
    const spec = rooms[id]
    const pending = Promise.all([this.read(spec.bed), this.read(spec.accent)]).then(([input, strike]) => {
      const bed = closeLoop(this.ctx, input)
      this.clips.delete(spec.bed)
      const kick = (rise: number) => {
        const samples = pressureWave(this.ctx.sampleRate, spec.bass, rise)
        const buffer = this.ctx.createBuffer(1, samples.length, this.ctx.sampleRate)
        buffer.copyToChannel(samples, 0)
        return buffer
      }
      return {
        bed,
        strike,
        offset: onset(strike),
        room: reflection(this.ctx, spec, id),
        sub: kick(lightRise(id)),
        crest: kick(0.23),
      }
    })
    this.cache.set(id, pending)
    // The active room and its neighbour stay hot. Let old long stereo
    // backgrounds go as the listener tours all twelve scenes.
    if (this.cache.size > 3) this.cache.delete(this.cache.keys().next().value!)
    return pending
  }
}
