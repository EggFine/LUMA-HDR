export const scenes = [
  {
    id: 'eclipse',
    title: '日蚀之境',
    en: 'Solar Eclipse',
    focus: '峰值亮度',
    description: '观察日冕的耀眼高光与深空暗部的细节层次。',
    x: 66.5,
    y: 36,
  },
  {
    id: 'aurora',
    title: '极光之夜',
    en: 'Northern Lights',
    focus: '平滑渐变',
    description: '沿着极光的边缘，寻找绿与蓝之间的色阶断层。',
    x: 69,
    y: 42,
  },
  {
    id: 'neon',
    title: '雨夜霓虹',
    en: 'Neon Rain',
    focus: '明暗对比',
    description: '对比霓虹灯牌与湿地倒影，留意暗巷里的人影轮廓。',
    x: 74,
    y: 46,
  },
  {
    id: 'abyss',
    title: '深海微光',
    en: 'Ocean Glow',
    focus: '暗部细节',
    description: '观察水母发光的细丝，辨认深蓝至纯黑的过渡。',
    x: 69,
    y: 38,
  },
  {
    id: 'plume',
    title: '色彩爆破',
    en: 'Color Burst',
    focus: '广色域',
    description: '检查高饱和色彩的交界处，留意细小粉尘的纹理。',
    x: 67,
    y: 48,
  },
] as const
export type Scene = (typeof scenes)[number]
export const tabs = [
  { id: 'gallery', name: '静帧画廊' },
  { id: 'patterns', name: '专项测试' },
  { id: 'dolby', name: 'Dolby Vision' },
] as const
export type Page = (typeof tabs)[number]['id']
export type Mode = 'auto' | 'sdr' | 'pq'
export const pad = (i: number) => String(i).padStart(2, '0')
export const sceneUrl = (id: string, pq: boolean) => './scenes/' + id + (pq ? '.avif' : '.webp')
export const fileUrl = (name: string) => './media/luma-' + name + '.mp4'
export function getPage(): Page {
  return tabs.find((p) => location.hash === '#' + p.id)?.id ?? 'gallery'
}
export function getStored<T>(key: string, fallback: T): T {
  try {
    let raw = localStorage.getItem('luma:' + key) ?? 'null'
    // Preserve previous pattern observations when comparing or exporting their parameters.
    if (key === 'results') raw = raw.replace(/ nits \p{P} (?=\d)/gu, ' nits / ')
    return JSON.parse(raw) ?? fallback
  } catch {
    return fallback
  }
}
export function setStored(key: string, value: unknown) {
  try {
    localStorage.setItem('luma:' + key, JSON.stringify(value))
  } catch {
    /* Session still works without storage. */
  }
}
