import { useEffect, useState } from 'react'
import { getStored, setStored } from './data'

export function useSaved<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => getStored(key, fallback))
  useEffect(() => setStored(key, value), [key, value])
  return [value, setValue] as const
}

function useQuery(query: string) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const sync = () => setMatches(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [query])
  return matches
}

export function useDisplay() {
  const hdr = useQuery('(dynamic-range: high)')
  const wide = useQuery('(color-gamut: p3)')
  const rec = useQuery('(color-gamut: rec2020)')
  const [avif, setAvif] = useState<boolean | null>(null)
  const [size, sizeChanged] = useState(0)
  useEffect(() => {
    const probe = new Image()
    probe.onload = () => setAvif(true)
    probe.onerror = () => setAvif(false)
    probe.src = './patterns/n203.avif'
    const refresh = () => sizeChanged((c) => c + 1)
    window.addEventListener('resize', refresh)
    return () => window.removeEventListener('resize', refresh)
  }, [])
  return {
    hdr,
    gamut: rec ? 'BT.2020' : wide ? 'Display P3' : 'sRGB',
    avif,
    size,
    resolution:
      Math.round(innerWidth * devicePixelRatio) + ' × ' + Math.round(innerHeight * devicePixelRatio),
  }
}
export type Display = ReturnType<typeof useDisplay>
export const formats = [
  ['Dolby Vision 8.1', 'dvh1.08.06'],
  ['Dolby Vision 5', 'dvh1.05.06'],
  ['HEVC Main 10', 'hvc1.2.4.L150.B0'],
  ['AV1 Main 10', 'av01.0.08M.10.0.110.09.16.09.0'],
] as const

export function useDecoders() {
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => {
    let cancelled = false
    const video = document.createElement('video')
    for (const [label, codec] of formats) {
      const contentType = 'video/mp4; codecs="' + codec + '"'
      const hd = codec.startsWith('av01')
      const fallback = video.canPlayType(contentType)
      const report = (value: string) => !cancelled && setValues((old) => ({ ...old, [label]: value }))
      report(fallback === 'probably' ? '可解码' : fallback ? '可能支持' : '未报告支持')
      navigator.mediaCapabilities
        ?.decodingInfo({
          type: 'file',
          video: {
            contentType,
            width: hd ? 1920 : 3840,
            height: hd ? 1080 : 2160,
            framerate: 24,
            bitrate: hd ? 6000000 : 24000000,
            colorGamut: 'rec2020',
            transferFunction: 'pq',
          },
        })
        .then((info) => {
          if (info.supported) report(info.smooth ? '支持流畅解码' : '可解码')
          else if (fallback) report('可能支持')
        })
        .catch(() => {})
    }
    return () => {
      cancelled = true
    }
  }, [])
  return values
}

export async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
    return true
  } catch {
    return false
  }
}

export function useFull() {
  const [full, setFull] = useState(!!document.fullscreenElement)
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])
  return full
}
