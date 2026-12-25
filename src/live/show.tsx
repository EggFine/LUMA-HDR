import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import {
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  EyeOff,
  X,
  ArrowUpRight,
  MousePointer2,
  Sparkles,
  AudioLines,
} from 'lucide-react'
import { fullscreen, useFull, useSaved } from '../display'
import { defaults, LiveEngine, type Output, type Settings } from './engine'
import './show.css'
import { worlds, keys } from './score'
import { defaultMix, rooms, type Mix } from '../sound/rooms'
function Glyph({ i }: { i: number }) {
  return (
    <svg
      className="glyph"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {i === 6 && (
        <>
          <circle cx="16" cy="16" r="8" />
          {Array.from({ length: 10 }, (_, n) => (
            <path key={n} d="M16 2q2 1 0 3" transform={'rotate(' + 36 * n + ' 16 16)'} />
          ))}
        </>
      )}
      {i === 7 && <path d="M18 2 6 18h8l-1 12 13-17h-9z" />}
      {i === 8 && <path d="M3 26V12h6v14m3 0V6h7v20m-4-20V2m7 24V15h6v11M2 27h28M15.5 11v2m0 4v2" />}
      {i === 9 && (
        <path d="M4 16a12 12 0 0 1 24 0q-12 4-24 0Zm7 0c0-8 3-11 5-12 2 1 5 4 5 12m-13 2c-3 3 3 5-1 8m6-8c-3 4 3 7-1 11m6-11c-3 3 4 5 0 10m6-10c-3 3 4 5 0 9" />
      )}
      {i === 10 && <path d="M16 2 30 16 16 30 2 16Zm0 6 8 8-8 8-8-8Zm0 5 3 3-3 3-3-3z" />}
      {i === 11 && (
        <>
          <path d="M6 26Q9 19 5 13m10 13Q15 14 22 7m-9 19q4-15-3-20m10 20 7-11" />
          <circle cx="10" cy="5" r="1.5" />
          <circle cx="23" cy="6" r="1.5" />
          <circle cx="27" cy="14" r="1.5" />
          <circle cx="5" cy="12" r="1.5" />
        </>
      )}
      {i === 5 && (
        <path d="M5 22C0 14 6 5 14 4c11-1 14 14 3 15-5 .5-6-6-2-7m12-2c5 8-1 17-9 18C7 29 4 14 15 13c5-.5 6 6 2 7" />
      )}
      {i === 0 && (
        <g transform="rotate(-23 16 16)">
          <circle r="8.5" cx="16" cy="16" />
          <path d="M7.95 13.75C4.2 14.2 2 14.98 2 16c0 1.87 6 3 14 3s14-1.13 14-3c0-1.02-2.2-1.8-5.95-2.25M3 16h26" />
        </g>
      )}
      {i === 1 && (
        <>
          <path d="M3 21c7 0 7-14 13-14s3 12 13 8M3 25c7 0 8-12 13-12s3 12 13 6M11 25c5-12 9 4 16-1" />
        </>
      )}
      {i === 2 &&
        Array.from({ length: 14 }, (_, j) => (
          <path
            key={j}
            d={j % 2 ? 'M16 6v5' : 'M16 2v7'}
            transform={'rotate(' + (360 * j) / 14 + ' 16 16)'}
          />
        ))}
      {i === 3 && (
        <>
          <path d="m16 3 12 7v12l-12 7-12-7V10L16 3Zm0 0v13m0 0L4 22m12-6 12 6M4 10l12 19 12-19" />
        </>
      )}
      {i === 4 && (
        <>
          <path d="M15 29c0-12 2-20 10-20M14 17C13 9 8 7 4 10m8 10c-3-5-7-5-10-2m16 3c4-7 9-6 12-3M15 6V3m5 4 2-3M9 6 7 4m15 18 3-2M7 21l3 2" />
          <circle cx="27" cy="12" r=".7" />
          <circle cx="5" cy="13" r=".6" />
        </>
      )}
    </svg>
  )
}

type Preferences = {
  settings: Settings
  set: (v: Settings) => void
  close: () => void
  output: Output | null
  audio: Mix
  setAudio: (v: Mix) => void
  toggleAudio: () => void
  muted: boolean
  scene: number
  replay: () => void
}
function Preferences({
  settings,
  set,
  close,
  output,
  audio,
  setAudio,
  toggleAudio,
  muted,
  scene,
  replay,
}: Preferences) {
  const ref = useRef<HTMLDialogElement>(null)
  const [listening, listen] = useState(false)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const adjust = (k: keyof Settings, v: unknown) => set({ ...settings, [k]: v })
  const channel = (name: keyof Mix, title: string, lo: number, hi: number, step: number) => (
    <label className="mix-row">
      <span>{title}</span>
      <input
        type="range"
        min={lo}
        max={hi}
        step={step}
        value={audio[name]}
        onChange={(e) => setAudio({ ...audio, [name]: e.target.valueAsNumber })}
      />
      <output>
        {name === 'offset'
          ? (audio.offset > 0 ? '+' : '') + audio.offset + ' ms'
          : Math.round(audio[name] * 100) + '%'}
      </output>
    </label>
  )
  const range = (
    k: 'glow' | 'speed' | 'exposure' | 'headroom' | 'impact',
    title: string,
    min: number,
    max: number,
    step: number,
  ) => (
    <label className="mix-row">
      <span>{title}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={settings[k] ?? defaults[k]}
        onChange={(e) => adjust(k, e.target.valueAsNumber)}
      />
      <output>
        {k === 'headroom' ? settings[k] + '×' : Math.round((settings[k] ?? defaults[k]) * 100) + '%'}
      </output>
    </label>
  )
  return (
    <dialog className="mix" {...{ closedby: 'any' }} ref={ref} onClose={close} aria-labelledby="mix-title">
      <div className="mix-top">
        <h1 id="mix-title">{listening ? '空间音效' : '光影调节'}</h1>
        <form method="dialog">
          <button className="tool" aria-label="关闭" autoFocus>
            <X />
          </button>
        </form>
      </div>
      <div className="mix-choose">
        <button aria-pressed={!listening} onClick={() => listen(false)}>
          <SlidersHorizontal />
          画面
        </button>
        <button aria-pressed={listening} onClick={() => listen(true)}>
          <AudioLines />
          声音
        </button>
      </div>
      {listening ? (
        <div className="sound-options">
          <div className="setting-line">
            <strong>{rooms[scene].title}</strong>
            <button onClick={toggleAudio}>
              {muted ? <VolumeX /> : <Volume2 />}
              {muted ? '开启音效' : '静音'}
            </button>
          </div>
          {channel('volume', '主音量', 0, 1, 0.01)}
          {channel('weight', '低频冲击', 0, 1.4, 0.05)}
          {channel('space', '空间混响', 0, 1.6, 0.05)}
          {channel('offset', '音画微调', -180, 180, 5)}
          <p>负值让声音提前，正值让声音延后。微调在下一次爆发时生效。</p>
          <button className="sound-replay" onClick={replay}>
            <Sparkles />
            {muted ? '开启声音并重放本幕' : '重放本幕'}
          </button>
        </div>
      ) : (
        <>
          <p className="mix-engine">
            {output
              ? output.backend +
                (output.ext && settings.range === 'extended' && !output.hdr
                  ? ' · 扩展信号，由系统映射'
                  : output.hdr && settings.range !== 'standard'
                    ? ' · HDR / Display P3'
                    : ' · SDR')
              : '正在连接渲染器'}
          </p>
          {output?.ext && (
            <div className="setting-line">
              <label htmlFor="dynamic-range">动态范围</label>
              <select
                id="dynamic-range"
                value={settings.range ?? 'auto'}
                onChange={(e) => adjust('range', e.target.value)}
              >
                <option value="auto">跟随系统</option>
                <option value="extended">HDR 扩展信号</option>
                <option value="standard">SDR</option>
              </select>
            </div>
          )}
          {range('exposure', '光强', 0.4, 2.2, 0.05)}
          {matchMedia('(prefers-reduced-motion: reduce)').matches ? (
            <p className="mix-engine">跟随系统减少动态效果，使用柔和转场</p>
          ) : (
            range('impact', '光爆强度', 0, 1, 0.05)
          )}
          {range('glow', '泛光', 0, 1.5, 0.01)}
          {range('speed', '流速', 0.2, 2.5, 0.05)}
          {output?.ext &&
            settings.range !== 'standard' &&
            (output.hdr || settings.range === 'extended') &&
            range('headroom', '高光上限', 1, 12, 1)}
          <div className="setting-line">
            <label htmlFor="quality">渲染精度</label>
            <select id="quality" value={settings.quality} onChange={(e) => adjust('quality', e.target.value)}>
              <option value="auto">自适应</option>
              <option value="native">精细</option>
              <option value="economy">省电</option>
            </select>
          </div>
          <div className="setting-line">
            <label htmlFor="tour">自动漫游</label>
            <select
              id="tour"
              value={settings.auto ? settings.interval : 0}
              onChange={(e) =>
                set({
                  ...settings,
                  auto: e.target.value !== '0',
                  interval: Number(e.target.value) || settings.interval,
                })
              }
            >
              <option value="0">停留在当前场景</option>
              {[10, 14, 18, 30, 60].map((n) => (
                <option key={n} value={n}>
                  每 {n} 秒
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className="mix-reset">
        <span>{listening ? 'M 音效 · R 重放光爆' : 'R 重放光爆 · H 隐藏 · F 全屏'}</span>
        <button onClick={() => (listening ? setAudio(defaultMix) : set(defaults))}>恢复默认</button>
      </div>
      <nav className="more" aria-label="更多内容">
        <a href="#dolby">
          Dolby Vision <ArrowUpRight />
        </a>
        <a href="#gallery">
          静帧画廊 <ArrowUpRight />
        </a>
        <a href="#patterns">
          测试图卡 <ArrowUpRight />
        </a>
      </nav>
    </dialog>
  )
}

export function Show() {
  const host = useRef<HTMLDivElement>(null)
  const progress = useRef<SVGCircleElement>(null)
  const engine = useRef<LiveEngine | null>(null)
  const [settings, set] = useSaved(
    'experience-v1',
    matchMedia('(prefers-reduced-motion: reduce)').matches ? { ...defaults, speed: 0.4 } : defaults,
  )
  const [idx, select] = useState(0)
  const [paused, pause] = useState(false)
  const [output, report] = useState<Output | null>(null)
  const [muted, mute] = useState(true)
  const [audio, setAudio] = useSaved('cinema-mix-v1', defaultMix)
  const [unlocked, unlock] = useState(false)
  const [mix, open] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const [manual, lock] = useState(false)
  const [message, tell] = useState('')
  const [announce, announceWorld] = useState(false)
  const focusTimer = useRef(0)
  const pointer = useRef<number | null>(null)
  const lastSwitch = useRef(0)
  const full = useFull()
  const current = worlds[idx]
  const awake = () => {
    setQuiet(false)
    clearTimeout(focusTimer.current)
    focusTimer.current = window.setTimeout(() => setQuiet(true), 5600)
  }
  const play = () => {
    engine.current?.setPlaying(paused)
    pause(!paused)
  }
  const maximize = async () => {
    if (!(await fullscreen())) tell('浏览器未允许全屏')
  }
  const sound = () => {
    try {
      engine.current?.sound(muted)
      if (muted) unlock(true)
      mute(!muted)
    } catch {
      tell('浏览器未允许声音')
    }
  }
  function audition() {
    open(false)
    if (paused) play()
    if (muted) sound()
    if (unlocked) engine.current?.replay()
  }
  function choice(i: number) {
    engine.current?.select(i)
    awake()
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return
    if (paused) play()
    pointer.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus({ preventScroll: true })
    engine.current?.down(e.clientX, e.clientY)
  }
  function release(e: PointerEvent, cancel = false) {
    if (e.pointerId !== pointer.current) return
    engine.current?.release(cancel)
    pointer.current = null
    if (e.pointerType === 'touch') awake()
  }
  function motion(e: PointerEvent) {
    if (e.isPrimary) engine.current?.pointer(e.clientX, e.clientY)
  }
  function focusControls(e: MouseEvent) {
    if ((e.target as Element).closest('.show-ui')) awake()
  }
  useEffect(() => {
    document.title = 'LUMA HDR · 光影宇宙'
    const live = new LiveEngine(
      host.current!,
      settings,
      select,
      report,
      (f) => {
        if (progress.current) progress.current.style.strokeDashoffset = String(1 - Math.min(1, f))
      },
      () => {
        mute(true)
        unlock(false)
        tell('声音未能启动，请检查浏览器的音频权限和本地素材。')
      },
    )
    engine.current = live
    awake()
    return () => {
      live.destroy()
      clearTimeout(focusTimer.current)
      engine.current = null
    }
  }, [])
  useEffect(() => {
    engine.current?.configure(settings)
  }, [settings])
  useEffect(() => engine.current?.configureMix(audio), [audio])
  useEffect(() => {
    if (engine.current) engine.current.editing = mix
    if (!mix) awake()
  }, [mix])
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => tell(''), 3000)
    return () => clearTimeout(id)
  }, [message])
  useEffect(() => {
    announceWorld(true)
    const id = setTimeout(() => announceWorld(false), 3600)
    return () => clearTimeout(id)
  }, [idx])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (mix || e.altKey || e.ctrlKey || e.metaKey) return
      const k = e.key.toLowerCase()
      if (k === 'h') {
        lock(!manual)
        awake()
        return
      }
      if (k === 'escape') {
        lock(false)
        awake()
        return
      }
      if (k === 'arrowleft' || k === 'arrowright') {
        engine.current?.skip(k === 'arrowleft' ? -1 : 1)
        e.preventDefault()
      }
      const requested = keys.indexOf(k)
      if (requested >= 0) choice(requested)
      if (k === 'f') void maximize()
      if (k === 'm') sound()
      if (k === 'r' && !e.repeat) engine.current?.replay()
      if (k === ' ' && !(e.target as Element)?.closest('button,a')) {
        e.preventDefault()
        play()
      }
      if (k === 'tab') lock(false)
      awake()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const idle = !paused && !mix && quiet
  return (
    <main
      className={
        'show' +
        (!output ? ' boot' : '') +
        (manual || idle ? ' idle' : '') +
        (!manual && announce ? ' announce' : '') +
        (manual ? ' clean-view' : '')
      }
      style={{ '--light': current.accent } as React.CSSProperties}
      onMouseMove={(e) => {
        if (!manual && pointer.current === null) awake()
        focusControls(e)
      }}
      onFocus={awake}
      onWheel={(e) => {
        if (mix || Math.abs(e.deltaY) < 18 || e.ctrlKey || performance.now() - lastSwitch.current < 1150)
          return
        lastSwitch.current = performance.now()
        engine.current?.skip(Math.sign(e.deltaY))
        awake()
      }}
    >
      <div
        ref={host}
        className="stage"
        tabIndex={-1}
        role="img"
        aria-label={current.title + '实时光场，' + current.hint}
        onPointerDown={down}
        onPointerMove={motion}
        onPointerUp={(e) => release(e)}
        onPointerCancel={(e) => release(e, true)}
        onLostPointerCapture={(e) => release(e, true)}
        onDoubleClick={() => {
          if (manual) {
            lock(false)
            awake()
          } else if (current.id !== 4) void maximize()
        }}
      />
      <header className="show-head show-ui">
        <div className="show-brand">
          <img src="./mark.svg" alt="" width="34" height="34" />
          LUMA<span>HDR</span>
        </div>
        <div className="show-tools">
          <button
            className="optical"
            aria-label="重放光爆"
            aria-keyshortcuts="R"
            onClick={() => engine.current?.replay()}
          >
            <Sparkles />
          </button>
          <button
            className={unlocked ? 'optical' : 'enable-sound'}
            aria-label={muted ? '开启音效' : '静音'}
            aria-keyshortcuts="M"
            onClick={sound}
          >
            {!unlocked ? (
              <>
                <AudioLines />
                <span>开启音效</span>
              </>
            ) : muted ? (
              <VolumeX />
            ) : (
              <Volume2 />
            )}
          </button>
          <button className="optical" aria-label="光影调节" aria-haspopup="dialog" onClick={() => open(true)}>
            <SlidersHorizontal />
          </button>
          <button
            className="optical hide-ui"
            aria-label="隐藏界面"
            onClick={() => {
              ;(document.activeElement as HTMLElement)?.blur()
              lock(true)
              tell('双击画面或按 H 恢复')
            }}
          >
            <EyeOff />
          </button>
          {document.fullscreenEnabled && (
            <button className="optical" aria-label={full ? '退出全屏' : '全屏'} onClick={maximize}>
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
        </div>
      </header>
      <footer className="show-foot">
        <div className="caption" key={idx}>
          <div lang="en" className="scene-counter">
            <b>
              {String(idx + 1).padStart(2, '0')} <span>/ {worlds.length}</span>
            </b>
            <i />
            {current.en}
          </div>
          <h1>{current.title}</h1>
          <p>
            <MousePointer2 />
            {current.hint}
          </p>
        </div>
        <nav className="orbit-selector show-ui" aria-label="光影世界">
          {worlds.map((w, i) => (
            <button
              key={i}
              aria-label={w.title}
              data-name={w.title + ' · ' + keys[i]}
              aria-keyshortcuts={keys[i]}
              onClick={() => choice(i)}
              aria-pressed={idx === i}
            >
              <Glyph i={w.id} />
            </button>
          ))}
        </nav>
        <div className="show-play show-ui">
          <button aria-label="上一幕" className="optical" onClick={() => engine.current?.skip(-1)}>
            <ChevronLeft />
          </button>
          <button className="transport" onClick={play} aria-label={paused ? '播放' : '暂停'}>
            <svg className="dial" viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="24.6" pathLength="1" ref={progress} />
            </svg>
            {paused ? <Play fill="currentColor" /> : <Pause fill="currentColor" />}
          </button>
          <button aria-label="下一幕" className="optical" onClick={() => engine.current?.skip(1)}>
            <ChevronRight />
          </button>
        </div>
      </footer>
      {message && (
        <div role="status" className="hint-bubble">
          {message}
        </div>
      )}
      {mix && (
        <Preferences
          {...{ settings, set, output, audio, setAudio, muted }}
          scene={current.id}
          toggleAudio={() => {
            if (muted && !unlocked) open(false)
            sound()
          }}
          replay={audition}
          close={() => open(false)}
        />
      )}
    </main>
  )
}
