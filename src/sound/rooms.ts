// Stable effect ids match the renderer. Atmosphere and reflections are
// independent of simulation speed; the flying sources follow the shader clock.
export type Accent = 'blast' | 'bolt' | 'engine' | 'bubble' | 'glass' | 'shell'
export interface Room {
  title: string
  bed: string
  bedLevel: number
  accent: Accent
  rate: number
  detail: number
  // Initial and settled frequency, decay seconds, mix level.
  bass: [number, number, number, number]
  // First reflection (ms), late decay (seconds), brightness (Hz), send, angular velocity.
  space: [number, number, number, number, number]
}
export const rooms: Room[] = [
  {
    title: '深空 / 引力回旋',
    bed: 'rift',
    bedLevel: 0.6,
    accent: 'blast',
    rate: 0.61,
    detail: 0.27,
    bass: [124, 30, 3.4, 0.94],
    space: [66, 3.4, 1540, 0.58, 0.53],
  },
  {
    title: '冰谷 / 远岸回声',
    bed: 'ice',
    bedLevel: 0.21,
    accent: 'glass',
    rate: 0.62,
    detail: 0.25,
    bass: [116, 43, 2.3, 0.66],
    space: [83, 3.1, 7100, 0.72, 0.19],
  },
  {
    title: '跃迁 / 掠行气流',
    bed: 'warp',
    bedLevel: 0.32,
    accent: 'engine',
    rate: 1.15,
    detail: 0.38,
    bass: [165, 39, 2.1, 0.97],
    space: [12, 1.25, 6800, 0.28, 2.74],
  },
  {
    title: '琉璃 / 近场折射',
    bed: 'prism',
    bedLevel: 0.22,
    accent: 'glass',
    rate: 0.91,
    detail: 0.39,
    bass: [137, 49, 1.62, 0.72],
    space: [17, 2.48, 8400, 0.71, 0.68],
  },
  {
    title: '河港 / 花火回落',
    bed: 'harbor',
    bedLevel: 0.26,
    accent: 'shell',
    rate: 0.94,
    detail: 0.46,
    bass: [142, 38, 2.4, 1],
    space: [97, 2.76, 4100, 0.57, 0.38],
  },
  {
    title: '墨池 / 贴耳涡流',
    bed: 'ink',
    bedLevel: 0.32,
    accent: 'bubble',
    rate: 1.32,
    detail: 0.37,
    bass: [106, 45, 1.83, 0.78],
    space: [8, 1.03, 3210, 0.28, 0.87],
  },
  {
    title: '日冕 / 熔火喷流',
    bed: 'sun',
    bedLevel: 0.5,
    accent: 'blast',
    rate: 0.95,
    detail: 0.4,
    bass: [149, 33, 2.85, 1],
    space: [39, 2.43, 3730, 0.39, 0.32],
  },
  {
    title: '风暴 / 海面雷鸣',
    bed: 'storm',
    bedLevel: 0.34,
    accent: 'bolt',
    rate: 0.88,
    detail: 0.53,
    bass: [162, 34, 3.39, 0.98],
    space: [79, 3.7, 2510, 0.63, 0.22],
  },
  {
    title: '夜城 / 隧道反射',
    bed: 'city',
    bedLevel: 0.48,
    accent: 'engine',
    rate: 0.78,
    detail: 0.36,
    bass: [139, 45, 1.73, 0.87],
    space: [21, 1.14, 5500, 0.38, 1.53],
  },
  {
    title: '深海 / 静水浮游',
    bed: 'jelly',
    bedLevel: 0.56,
    accent: 'bubble',
    rate: 0.73,
    detail: 0.38,
    bass: [104, 32, 2.98, 0.78],
    space: [46, 3.48, 980, 0.63, 0.22],
  },
  {
    title: '镜厅 / 石壁回响',
    bed: 'hall',
    bedLevel: 0.46,
    accent: 'glass',
    rate: 0.43,
    detail: 0.42,
    bass: [112, 36, 2.85, 0.92],
    space: [52, 4.05, 5820, 0.76, 0.84],
  },
  {
    title: '旷野 / 风过光穗',
    bed: 'meadow',
    bedLevel: 0.32,
    accent: 'blast',
    rate: 1.44,
    detail: 0.18,
    bass: [99, 42, 2.36, 0.68],
    space: [34, 1.73, 3900, 0.34, 0.19],
  },
]

export interface Mix {
  volume: number
  weight: number
  space: number
  offset: number
}

export const defaultMix: Mix = { volume: 0.78, weight: 1, space: 1, offset: 0 }
