// Inspect ISO BMFF video sample descriptions only. Never copy the media payload into memory.
export type VideoInfo = {
  codec: string
  width: number
  height: number
  primaries?: number
  transfer?: number
  depth?: number
  dv?: { profile: number; level: number; compatibility: number; rpu: boolean }
}
const tag = (v: DataView, offset: number) =>
  String.fromCharCode(...new Uint8Array(v.buffer, v.byteOffset + offset, 4))
function header(v: DataView, x: number, size: number) {
  if (x + 8 > v.byteLength) return
  const kind = tag(v, x + 4)
  let length = v.getUint32(x) || size
  let bytes = 8
  if (length === 1) {
    if (x + 16 > v.byteLength) return
    length = Number(v.getBigUint64(x + 8))
    bytes = 16
  }
  if (length < bytes || length > size || !Number.isSafeInteger(length)) return
  return { kind, length, bytes }
}

function sample(v: DataView, start: number, end: number, depth = 0): VideoInfo | undefined {
  if (depth > 6) return
  for (let i = start; i + 8 <= end;) {
    const box = header(v, i, end - i)
    if (!box) return
    const p = i + box.bytes,
      stop = i + box.length
    if (['trak', 'mdia', 'minf', 'stbl', 'stsd'].includes(box.kind)) {
      const info = sample(v, p + (box.kind === 'stsd' ? 8 : 0), stop, depth + 1)
      if (info) return info
    } else if (
      ['hev1', 'hvc1', 'dvh1', 'dvhe', 'av01', 'avc1', 'vp09', 'avc3', 'dav1'].includes(box.kind) &&
      stop >= p + 78
    ) {
      const track: VideoInfo = { codec: box.kind, width: v.getUint16(p + 24), height: v.getUint16(p + 26) }
      for (let at = p + 78; at + 8 <= stop;) {
        const sub = header(v, at, stop - at)
        if (!sub) break
        const q = at + sub.bytes,
          bytes = sub.length - sub.bytes
        if (['dvvC', 'dvcC', 'dvwC'].includes(sub.kind) && bytes >= 5) {
          track.dv = {
            profile: v.getUint8(q + 2) >> 1,
            level: (v.getUint16(q + 2) >> 3) & 63,
            compatibility: v.getUint8(q + 4) >> 4,
            rpu: !!(v.getUint8(q + 3) & 4),
          }
        }
        if (sub.kind === 'colr' && bytes >= 10 && ['nclx', 'nclc'].includes(tag(v, q))) {
          track.primaries = v.getUint16(q + 4)
          track.transfer = v.getUint16(q + 6)
        }
        if (sub.kind === 'hvcC' && bytes >= 18) track.depth = (v.getUint8(q + 17) & 7) + 8
        if (sub.kind === 'av1C' && bytes >= 3)
          track.depth = v.getUint8(q + 2) & 64 ? (v.getUint8(q + 2) & 32 ? 12 : 10) : 8
        at += sub.length
      }
      return track
    }
    i = stop
  }
}

export async function inspectMovie(file: Blob): Promise<VideoInfo | undefined> {
  for (let offset = 0, cnt = 0; offset + 8 <= file.size && cnt < 512; cnt++) {
    const data = new DataView(await file.slice(offset, offset + 16).arrayBuffer())
    const box = header(data, 0, file.size - offset)
    if (!box) return
    if (box.kind === 'moov') {
      if (box.length > 32 * 1024 * 1024) return
      const v = new DataView(await file.slice(offset + box.bytes, offset + box.length).arrayBuffer())
      return sample(v, 0, v.byteLength)
    }
    offset += box.length
  }
}
export function describe(info: VideoInfo) {
  const dv = info.dv
  return [
    info.codec,
    info.depth && info.depth + '-bit',
    info.primaries === 9 ? 'BT.2020' : info.primaries === 1 ? 'BT.709' : null,
    info.transfer === 16 ? 'PQ' : info.transfer === 18 ? 'HLG' : null,
    dv
      ? 'Dolby Vision P' + dv.profile + (dv.profile === 8 ? '.' + dv.compatibility : '') + ' L' + dv.level
      : null,
    dv?.rpu ? '标有 RPU' : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
