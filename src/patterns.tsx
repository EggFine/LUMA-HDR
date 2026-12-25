import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, CircleAlert, CircleHelp, Download, X, Pause, Play, EyeOff } from 'lucide-react'
import { pad } from './data'
import { brightness, highlights, pq as encode, shadows } from './signal'
import type { Display } from './display'
import { Pager, useControls } from './scenes'

export const patterns = [
  {
    name: '高光阶梯',
    id: 'peaks',
    spec: '100 – 10,000 nits',
    hint: '观察相邻白块的差异。最亮几格合并可能来自系统色调映射。',
  },
  {
    name: '暗部层次',
    id: 'shadows',
    spec: '0 – 1 nit',
    hint: '等工具栏淡出，让眼睛适应黑暗。以最左侧纯黑为参考，找出最暗的可辨色块。',
  },
  {
    name: '渐变精度',
    id: 'ramp',
    spec: '8-bit / 10-bit',
    hint: '上方为 8 位量化，下方为 10 位量化。观察灰阶过渡是否有条纹或偏色。',
  },
  {
    name: '色域对比',
    id: 'gamut',
    spec: 'sRGB / P3 / BT.2020',
    hint: '三行从上到下依次为 sRGB、Display P3 和 BT.2020 原色。比较同列色块的饱和度。',
  },
  {
    name: '峰值白窗',
    id: 'window',
    spec: '1% – 100% 面积',
    hint: '从小面积开始。保持信号值，放大白窗，观察亮度变化。全白画面请短时查看。',
  },
  {
    name: '动态控光',
    id: 'motion',
    spec: '移动光斑',
    hint: '跟随光斑移动，观察周围的光晕、拖尾和背光响应。',
  },
  {
    name: '棋盘对比',
    id: 'grid',
    spec: '黑白相间',
    hint: '观察黑格受到相邻白格影响的程度，并留意白格是否均匀。',
  },
  {
    name: '星场控光',
    id: 'stars',
    spec: '微小高光',
    hint: '留意星点是否被局部调光吞没，星点附近的背景是否发灰。',
  },
  {
    name: '纯色检查',
    id: 'flat',
    spec: '均匀性 / 坏点',
    hint: '切换黑、白、灰和三原色，检查坏点、边缘漏光与面板色偏。',
  },
] as const
type Kind = (typeof patterns)[number]['id']
type Observation = { ok: boolean; signal: string; params: string }
export type Results = Partial<Record<Kind, Observation>>

function exportResults(results: Results, display: Display) {
  const data = {
    time: new Date().toISOString(),
    viewport: display.resolution,
    hdrReported: display.hdr,
    gamut: display.gamut,
    observations: patterns.map((p) => ({ name: p.name, result: results[p.id] ?? null })),
    note: '主观观察记录，非仪表测量。',
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = 'LUMA-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

type ListProps = {
  open: (i: number) => void
  results: Results
  pq: boolean
  display: Display
  help: () => void
}
export function Cards({ open, results, pq, display, help }: ListProps) {
  const n = Object.keys(results).length
  return (
    <main className="lab">
      <div className="lab-heading">
        <div>
          <div className="eyebrow">
            <span>TEST PATTERNS</span>
            <i />
            {pq ? 'PQ · 10-BIT' : 'SDR'}
          </div>
          <h1>专项测试</h1>
        </div>
        <div className="shelf-tools">
          <button className="guide-link" onClick={help}>
            <CircleHelp />
            测试指南
          </button>
          <button className="secondary mini" disabled={!n} onClick={() => exportResults(results, display)}>
            <Download />
            导出记录 {n}/{patterns.length}
          </button>
        </div>
      </div>
      <p className="lab-caption">
        {pq
          ? '亮度标注为 PQ 信号目标值，实际输出取决于设备和色调映射。'
          : '当前为 SDR 预览，亮度阶梯将压缩显示。点击顶部状态查看设备能力。'}
      </p>
      <ol className="card-grid">
        {patterns.map((p, i) => {
          const r = results[p.id]
          return (
            <li key={p.id}>
              <button onClick={() => open(i)}>
                <div className={'sample sample-' + p.id} aria-hidden="true">
                  <span className="sample-number">{pad(i + 1)}</span>
                  {p.id === 'stars' && <Stars pq={false} value={203} />}
                </div>
                <div className="card-info">
                  <div>
                    <strong>{p.name}</strong>
                    <small>{p.spec}</small>
                  </div>
                  {r ? (
                    <span className={r.ok ? 'pass' : 'warn'}>
                      {r.ok ? <Check /> : <CircleAlert />}
                      {r.ok ? '正常' : '异常'}
                    </span>
                  ) : (
                    <Play size={18} />
                  )}
                </div>
              </button>
            </li>
          )
        })}
      </ol>
    </main>
  )
}

function Patch({ value, pq, dark = false }: { value: number; pq: boolean; dark?: boolean }) {
  if (pq) return <img alt="" className="patch" src={'./patterns/n' + value + '.avif'} width="64" height="32" />
  const level = dark ? Math.round(43 * Math.pow(value, 0.46)) : Math.round(255 * encode(value))
  return (
    <span className="patch" style={{ backgroundColor: 'rgb(' + level + ' ' + level + ' ' + level + ')' }} />
  )
}

function Stars({ pq, value }: { pq: boolean; value: number }) {
  return (
    <div className="stars" aria-hidden="true">
      {Array.from({ length: 190 }, (_, i) => {
        const frac = (n: number) => n - Math.floor(n)
        const s = 1 + Math.floor(frac(Math.sin(i * 122) * 929.12) ** 7 * 6)
        return (
          <span
            key={i}
            style={{
              width: s,
              height: s,
              left: 100 * frac(Math.sin(1 + i) * 32348.1) + '%',
              top: 100 * frac(Math.sin(i * 25) * 2345.23) + '%',
            }}
          >
            <Patch pq={pq} value={value} />
          </span>
        )
      })}
    </div>
  )
}
function Gamut({ pq }: { pq: boolean }) {
  return (
    <div className="bands">
      {['709', 'p3', '2020'].map((space, i) => (
        <div key={space}>
          <small>{['sRGB', 'Display P3', 'BT.2020'][i]}</small>
          {pq ? (
            <img alt="" width="600" height="32" src={'./patterns/' + space + '.avif'} />
          ) : (
            <div className="rgb">
              {['1 0 0', '1 1 0', '0 1 0', '0 1 1', '0 0 1', '1 0 1'].map((c, j) => (
                <span
                  key={c}
                  style={{
                    background: ['red', 'yellow', 'lime', 'cyan', 'blue', 'magenta'][j],
                    backgroundColor: 'color(' + ['srgb', 'display-p3', 'rec2020'][i] + ' ' + c + ')',
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
function Ramp({ pq }: { pq: boolean }) {
  return (
    <div className="bands">
      {[8, 10].map((bits) => (
        <div key={bits}>
          <small>
            {bits}-bit{pq ? ' · PQ' : ' · SDR 预览'}
          </small>
          {pq ? (
            <img width="4096" height="32" alt="" src={'./patterns/ramp' + bits + '.avif'} />
          ) : (
            <div className="rgb">
              {Array.from({ length: 2 ** bits }, (_, i) => (
                <span
                  key={i}
                  style={{
                    backgroundColor:
                      'rgb(' +
                      Array(3)
                        .fill((i / (2 ** bits - 1)) * 255)
                        .join(' ') +
                      ')',
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

const fills = ['#000', '#fff', '#808080', '#f00', '#0f0', '#00f']
const colors = ['黑', '白', '灰', '红', '绿', '蓝']
type PatternProps = {
  pattern: number
  pq: boolean
  results: Results
  update: (r: Results) => void
  next: (d: number) => void
  exit: () => void
}
export function PatternView({ pattern, pq, results, update, next, exit }: PatternProps) {
  const { hidden, wake } = useControls()
  const view = useRef<HTMLElement>(null)
  const [nit, brightnessTo] = useState(203)
  const [area, resize] = useState(10)
  const [speed, period] = useState(5)
  const [stopped, pause] = useState(false)
  const [color, fill] = useState(0)
  const [cols, divide] = useState(6)
  const [reference, setReference] = useState(false)
  const [limit, setLimit] = useState<Record<string, string>>({})
  const data = patterns[pattern],
    id = data.id
  const hasLevel = ['motion', 'window', 'stars', 'grid'].includes(id)
  const scale = id === 'shadows' ? shadows : highlights
  const signal = id === 'flat' ? 'sRGB' : pq ? 'PQ' : 'SDR 预览'
  const current = results[id]
  const stepped = id === 'peaks' || id === 'shadows'
  const bound = id === 'peaks' ? '可辨上限' : '可辨下限'
  const selected = limit[id] ?? (current?.signal === signal ? current.params.match(/[\d.]+/)?.[0] : '') ?? ''
  const params = stepped
    ? selected
      ? bound + ' ' + selected + ' nits'
      : ''
    : [
        hasLevel ? nit + ' nits' : '',
        id === 'window'
          ? area + '%'
          : id === 'motion'
            ? speed + ' s'
            : id === 'flat'
              ? colors[color]
              : id === 'grid'
                ? cols + ' 列'
                : '',
      ]
        .filter(Boolean)
        .join(' · ')
  function mark(ok: boolean) {
    const copy = { ...results }
    if (current?.ok === ok && current.signal === signal && current.params === params) delete copy[id]
    else copy[id] = { ok, signal, params }
    update(copy)
  }
  useEffect(() => {
    view.current?.focus()
    wake()
  }, [pattern])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element)?.matches('select,input,button')) return
      if (e.key === ' ' && id === 'motion') {
        e.preventDefault()
        pause((val) => !val)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [id])
  // CSS dimensions are percentages of each viewport axis. Their product is the requested area.
  const linear = Math.sqrt(area / 100) * 100 + '%'
  return (
    <main
      ref={view}
      tabIndex={-1}
      className={'test-screen patterns' + (hidden ? ' clean' : '')}
      onPointerMove={wake}
      onPointerDown={wake}
      onFocus={wake}
    >
      <div className="test-art" aria-label={data.name} role="img">
        {stepped && (
          <div className={'steps ' + id}>
            {scale.map((v) => (
              <div key={v}>
                <Patch value={v} pq={pq} dark={id === 'shadows'} />
                {id === 'peaks' && pq && reference && <i className="reference-white" />}
                <small>{v}</small>
              </div>
            ))}
          </div>
        )}
        {id === 'ramp' && <Ramp pq={pq} />}
        {id === 'gamut' && <Gamut pq={pq} />}
        {id === 'window' && (
          <div style={{ width: linear, height: linear }}>
            <Patch value={nit} pq={pq} />
          </div>
        )}
        {id === 'motion' && (
          <div
            className="walker"
            style={
              { '--tempo': speed + 's', animationPlayState: stopped ? 'paused' : 'running' } as CSSProperties
            }
          >
            <Patch value={nit} pq={pq} />
          </div>
        )}
        {id === 'stars' && <Stars pq={pq} value={nit} />}
        {id === 'grid' && (
          <div className="checker" style={{ gridTemplateColumns: 'repeat(' + cols + ',1fr)' }}>
            {Array.from({ length: cols * Math.max(2, Math.round(cols * 0.6)) }, (_, i) => (
              <div key={i}>{(Math.floor(i / cols) + i) % 2 === 1 && <Patch pq={pq} value={nit} />}</div>
            ))}
          </div>
        )}
        {id === 'flat' && <div className="patch" style={{ backgroundColor: fills[color] }} />}
      </div>
      <div className="hud hud-top">
        <button onClick={exit} className="hud-icon" aria-label="退出专项测试">
          <X />
        </button>
        <h1>
          {data.name}
          <small>
            {signal} · {data.spec}
          </small>
        </h1>
        <Pager next={next} />
      </div>
      <div className="hud pattern-hud">
        <p>
          {id === 'peaks' && reference && pq
            ? '中心小块为网页白。若周围比它更亮，当前画面能显示超出网页白的高光。'
            : data.hint}
        </p>
        <div className="pattern-tools">
          {id === 'peaks' && pq && (
            <label>
              网页白参照
              <input
                type="checkbox"
                className="switch"
                checked={reference}
                onChange={(e) => setReference(e.target.checked)}
              />
            </label>
          )}
          {stepped && (
            <label>
              {bound}
              <select value={selected} onChange={(e) => setLimit({ ...limit, [id]: e.target.value })}>
                <option value="">未标注</option>
                {scale
                  .filter((v) => v > 0)
                  .map((v) => (
                    <option key={v} value={v}>
                      {v} nits
                    </option>
                  ))}
              </select>
            </label>
          )}
          {hasLevel && (
            <label>
              信号
              <select value={nit} onChange={(e) => brightnessTo(Number(e.target.value))}>
                {brightness.map((v) => (
                  <option key={v} value={v}>
                    {v} nits
                  </option>
                ))}
              </select>
            </label>
          )}
          {id === 'window' && (
            <label>
              面积
              <select value={area} onChange={(e) => resize(Number(e.target.value))}>
                {[1, 2, 5, 10, 25, 50, 75, 100].map((v) => (
                  <option key={v} value={v}>
                    {v}%
                  </option>
                ))}
              </select>
            </label>
          )}
          {id === 'flat' && (
            <label>
              颜色
              <select value={color} onChange={(e) => fill(Number(e.target.value))}>
                {colors.map((v, i) => (
                  <option key={v} value={i}>
                    {v}色
                  </option>
                ))}
              </select>
            </label>
          )}
          {id === 'motion' && (
            <>
              <label>
                周期
                <select value={speed} onChange={(e) => period(Number(e.target.value))}>
                  {[1, 2, 5, 10].map((v) => (
                    <option key={v} value={v}>
                      {v} 秒
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="tool"
                aria-label={stopped ? '播放光斑' : '暂停光斑'}
                onClick={() => pause(!stopped)}
              >
                {stopped ? <Play /> : <Pause />}
              </button>
            </>
          )}
          {id === 'grid' && (
            <label>
              密度
              <select value={cols} onChange={(e) => divide(Number(e.target.value))}>
                {[2, 4, 6, 10, 16, 24].map((v) => (
                  <option key={v} value={v}>
                    {v} 列
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="record">
            <span>记录</span>
            {[true, false].map((pass) => (
              <button
                key={String(pass)}
                aria-pressed={current?.ok === pass && current.params === params && current.signal === signal}
                onClick={() => mark(pass)}
              >
                {pass ? <Check /> : <CircleAlert />}
                {pass ? '正常' : '异常'}
              </button>
            ))}
          </div>
          <span className="mini-help">
            <EyeOff size={15} />
            静置隐藏 · H
          </span>
        </div>
      </div>
    </main>
  )
}
