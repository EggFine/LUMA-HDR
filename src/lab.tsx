import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  CircleHelp,
  Maximize,
  Minimize,
  Settings,
  X,
  Monitor,
  SlidersHorizontal,
  Check,
} from 'lucide-react'
import { scenes, getPage, tabs, type Mode } from './data'
import { useDisplay, useSaved, fullscreen, useFull, useDecoders, formats, type Display } from './display'
import { Gallery, Viewer } from './scenes'
import { Cards, PatternView, patterns, type Results } from './patterns'
import { Dolby } from './dolby'

function DoubleD() {
  return (
    <svg aria-hidden="true" width="24" height="17" viewBox="0 0 28 18" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M0 0h13v18H0zm3.4 2.1v13.8a6.9 6.9 0 0 0 0-13.8M15 0h13v18H15zm9.6 2.1a6.9 6.9 0 1 0 0 13.8z"
      />
    </svg>
  )
}

type Panel = 'status' | 'options' | 'help'
function Modal({
  title,
  close,
  icon,
  children,
}: {
  title: string
  close: () => void
  icon: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="modal-title" {...{ closedby: 'any' }}>
      <div className="modal-head">
        <h1 id="modal-title">
          {icon}
          {title}
        </h1>
        <form method="dialog">
          <button className="tool" aria-label="关闭" autoFocus>
            <X />
          </button>
        </form>
      </div>
      {children}
    </dialog>
  )
}

function Diagnostics({ display, pq }: { display: Display; pq: boolean }) {
  const codecs = useDecoders()
  return (
    <>
      <div className="readout">
        <span className={'led ' + (display.hdr ? 'green' : '')} />
        {display.hdr ? '浏览器报告 HDR 可用' : '当前窗口未报告 HDR'}
      </div>
      <dl className="stats">
        <div>
          <dt>视口像素</dt>
          <dd>{display.resolution}</dd>
        </div>
        <div>
          <dt>浏览器报告色域</dt>
          <dd>{display.gamut}</dd>
        </div>
        <div>
          <dt>10-bit AVIF 解码</dt>
          <dd>{display.avif === null ? '检测中' : display.avif ? '支持' : '未通过'}</dd>
        </div>
        <div>
          <dt>场景与图卡</dt>
          <dd>{pq ? 'BT.2020 / PQ 信号' : 'SDR 预览'}</dd>
        </div>
      </dl>
      <h2 className="subhead">视频解码能力</h2>
      <dl className="stats">
        {formats.map(([name]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{codecs[name] ?? '检测中'}</dd>
          </div>
        ))}
      </dl>
      <p className="note">
        结果来自当前浏览器和系统。解码能力无法确认屏幕的峰值亮度、实际位深或 Dolby Vision 模式。
      </p>
    </>
  )
}

function Help() {
  return (
    <div className="help">
      <h2>准备屏幕</h2>
      <p>在系统显示设置中启用 HDR，关闭夜间色温和自动亮度。把窗口移到待测屏幕，调暗环境光，全屏观察。</p>
      <h2>读懂画面</h2>
      <p>
        场景由原创静帧扩展高光并编码为 10-bit PQ，峰值目标为 1,000 nits。对比模式左侧为独立的 SDR
        映射，右侧由输出设置决定。SDR 屏上仅预览两种色调映射。
      </p>
      <p>
        专项测试中的 nits
        均为信号目标值。系统和屏幕可能重映射亮度，精确测量需要亮度计。白窗请从低亮度、小面积开始。
      </p>
      <h2>快捷键</h2>
      <dl className="stats">
        {[
          ['← / →', '切换场景或图卡'],
          ['空格', '播放或暂停'],
          ['C', '切换分屏对比'],
          ['H', '显示或隐藏测试工具'],
          ['F', '切换全屏'],
          ['Esc', '退出当前测试或全屏'],
        ].map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{key}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

type Test = 'slide' | 'compare' | 'pattern' | null
export default function Lab() {
  const [page, setPage] = useState(getPage)
  const [index, select] = useState(0)
  const [pattern, setPattern] = useState(0)
  const [results, update] = useSaved<Results>('results', {})
  const [panel, setPanel] = useState<Panel | null>(null)
  const [testing, setTest] = useState<Test>(null)
  const [mode, setMode] = useSaved<Mode>('mode', 'auto')
  const [seconds, setSeconds] = useSaved('seconds', 12)
  const [autoFull, setAutoFull] = useSaved('auto-full', true)
  const [fullError, setFullError] = useState(false)
  const display = useDisplay()
  const isFull = useFull()
  const activeFull = useRef(false)
  const trigger = useRef<HTMLElement | null>(null)
  const pq = display.avif === true && (mode === 'pq' || (mode === 'auto' && display.hdr))
  const next = useCallback((d: number) => select((prev) => (prev + scenes.length + d) % scenes.length), [])
  const nextPattern = useCallback(
    (d: number) => setPattern((prev) => (prev + patterns.length + d) % patterns.length),
    [],
  )
  const expand = useCallback(async () => {
    const wasAutomatic = activeFull.current
    if (document.fullscreenElement) activeFull.current = false
    if (!(await fullscreen())) {
      activeFull.current = wasAutomatic
      setFullError(true)
      window.setTimeout(() => setFullError(false), 4000)
    }
  }, [])
  const exit = useCallback(() => {
    setTest(null)
    if (activeFull.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    activeFull.current = false
    const previous = trigger.current
    trigger.current = null
    requestAnimationFrame(() => previous?.isConnected && previous.focus({ preventScroll: true }))
  }, [])
  function start(kind: Test, i?: number) {
    trigger.current = document.activeElement as HTMLElement
    if (i !== undefined) setPattern(i)
    if (!document.fullscreenElement && autoFull && document.fullscreenEnabled) {
      activeFull.current = true
      void document.documentElement.requestFullscreen().catch(() => {
        activeFull.current = false
      })
    }
    setTest(kind)
  }
  useEffect(() => {
    const change = () => {
      if (!document.fullscreenElement && activeFull.current) exit()
    }
    const navigate = () => {
      exit()
      setPage(getPage())
      window.scrollTo(0, 0)
      setPanel(null)
    }
    window.addEventListener('hashchange', navigate)
    document.addEventListener('fullscreenchange', change)
    return () => {
      window.removeEventListener('hashchange', navigate)
      document.removeEventListener('fullscreenchange', change)
    }
  }, [exit])
  useEffect(() => {
    document.title =
      (testing === 'pattern'
        ? patterns[pattern].name
        : testing
          ? scenes[index].title
          : tabs.find((t) => t.id === page)?.name) + ' | LUMA HDR'
  }, [page, index, pattern, testing])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        panel ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.defaultPrevented ||
        (e.target as Element)?.matches('video,textarea')
      )
        return
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        if (testing) exit()
        return
      }
      if (k === 'f' && document.fullscreenEnabled) void expand()
      if ((e.target as Element)?.matches('select,input:not(.scrub)')) return
      if ((e.target as Element)?.matches('.scrub') && k !== 'c') return
      if ((page === 'gallery' || testing === 'pattern') && (k === 'arrowleft' || k === 'arrowright')) {
        e.preventDefault()
        ;(testing === 'pattern' ? nextPattern : next)(k === 'arrowleft' ? -1 : 1)
      }
      if (page !== 'gallery') return
      if (k === 'c') {
        if (testing) setTest(testing === 'compare' ? 'slide' : 'compare')
        else start('compare')
      }
      if (!testing && k === ' ' && !(e.target as Element)?.closest('a,button')) {
        e.preventDefault()
        start('slide')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const status =
    page === 'dolby'
      ? display.hdr
        ? 'HDR 可用'
        : '未报告 HDR'
      : pq
        ? display.hdr
          ? 'HDR 可用'
          : 'PQ 信号'
        : 'SDR 预览'
  return (
    <div className={'app page-' + (page === 'gallery' ? 'scenes' : page)}>
      {fullError && (
        <div role="status" className="toast">
          浏览器未允许全屏，可使用系统全屏功能。
        </div>
      )}
      <div className="shell" inert={!!testing}>
        <header className="site-header">
          <a className="brand" href="#live" aria-description="返回实时光场">
            <img src="./mark.svg" alt="" width="38" height="38" />
            <b>LUMA</b>
            <span>HDR</span>
          </a>
          <nav aria-label="主导航">
            {tabs.map((t) => (
              <a key={t.id} href={'#' + t.id} aria-current={page === t.id ? 'page' : undefined}>
                {t.id === 'dolby' && <DoubleD />}
                {t.name}
              </a>
            ))}
          </nav>
          <div className="utility">
            <button
              className="status"
              onClick={() => setPanel('status')}
              aria-haspopup="dialog"
              aria-label={status + '，查看设备检测'}
            >
              <span className={'led ' + ((pq || page === 'dolby') && display.hdr ? 'green' : '')} />
              {status}
              <ChevronDown size={15} />
            </button>
            <span className="divider" />
            <button className="tool" onClick={() => setPanel('options')} aria-label="测试设置">
              <Settings />
            </button>
            {document.fullscreenEnabled && (
              <button className="tool expand" aria-label={isFull ? '退出全屏' : '全屏'} onClick={expand}>
                {isFull ? <Minimize /> : <Maximize />}
              </button>
            )}
          </div>
        </header>
        {page === 'gallery' && (
          <Gallery {...{ index, select, next, pq }} start={start} help={() => setPanel('help')} />
        )}
        {page === 'patterns' && (
          <Cards
            {...{ results, pq, display }}
            open={(i) => start('pattern', i)}
            help={() => setPanel('help')}
          />
        )}
        {page === 'dolby' && <Dolby inspect={() => setPanel('status')} />}
      </div>
      {testing === 'pattern' && (
        <PatternView {...{ pattern, results, update, exit, pq }} next={nextPattern} />
      )}
      {(testing === 'slide' || testing === 'compare') && (
        <Viewer
          {...{ index, seconds, next, exit, pq }}
          compare={testing === 'compare'}
          toggle={() => setTest(testing === 'slide' ? 'compare' : 'slide')}
        />
      )}
      {panel && (
        <Modal
          icon={panel === 'status' ? <Monitor /> : panel === 'help' ? <CircleHelp /> : <SlidersHorizontal />}
          title={panel === 'status' ? '设备检测' : panel === 'help' ? '测试指南' : '测试设置'}
          close={() => setPanel(null)}
        >
          {panel === 'status' && (
            <>
              <Diagnostics display={display} pq={pq} />
              <button className="secondary wide-btn" onClick={() => setPanel('options')}>
                <Settings />
                调整页面输出
              </button>
            </>
          )}
          {panel === 'help' && <Help />}
          {panel === 'options' && (
            <>
              <h2 className="subhead">场景与图卡输出</h2>
              <div className="modes">
                {(
                  [
                    ['auto', '自动选择', '跟随当前窗口的 HDR 能力'],
                    [
                      'pq',
                      'PQ 信号',
                      display.avif
                        ? '直接发送 10 位 PQ 图像，由系统映射亮度'
                        : '此浏览器未通过 10 位 AVIF 解码测试',
                    ],
                    ['sdr', 'SDR 预览', '以标准动态范围预览'],
                  ] as const
                ).map(([val, title, desc]) => (
                  <button
                    key={val}
                    disabled={val === 'pq' && !display.avif}
                    aria-pressed={mode === val}
                    onClick={() => setMode(val)}
                  >
                    <span>
                      {title}
                      <small>{desc}</small>
                    </span>
                    {mode === val && <Check size={18} />}
                  </button>
                ))}
              </div>
              <p className="setting-line">
                <label htmlFor="delay">每个场景停留</label>
                <select id="delay" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                  {[5, 8, 12, 20, 30, 60].map((v) => (
                    <option key={v} value={v}>
                      {v} 秒
                    </option>
                  ))}
                </select>
              </p>
              <p className="setting-line">
                <label htmlFor="auto-full">测试时自动全屏</label>
                <input
                  id="auto-full"
                  type="checkbox"
                  className="switch"
                  checked={autoFull}
                  onChange={(e) => setAutoFull(e.target.checked)}
                />
              </p>
              <button className="secondary wide-btn" onClick={() => setPanel('help')}>
                <CircleHelp />
                测试指南与快捷键
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
