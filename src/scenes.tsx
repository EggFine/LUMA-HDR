import { useEffect, useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  X,
  Sun,
  Pause,
  Play,
  Columns2,
  CircleHelp,
  ChevronsLeftRight,
  ArrowLeft,
  ArrowRight,
  ScanLine,
  Expand,
  Shrink,
} from 'lucide-react'
import { scenes, pad, sceneUrl, type Scene } from './data'

function StageImage({ scene, pq }: { scene: Scene; pq: boolean }) {
  const [failed, fail] = useState(false)
  return (
    <img
      className="art"
      src={sceneUrl(scene.id, pq && !failed)}
      onError={() => fail(true)}
      alt={scene.title}
      fetchPriority="high"
      width="1819"
      height="865"
    />
  )
}

export function Pager({ next }: { next: (n: number) => void }) {
  return (
    <div className="pager">
      <button aria-label="上一个" onClick={() => next(-1)}>
        <ChevronLeft />
      </button>
      <button aria-label="下一个" onClick={() => next(1)}>
        <ChevronRight />
      </button>
    </div>
  )
}
function useSwipe(next: (n: number) => void, disabled = false) {
  const start = useRef<[number, number]>([0, 0])
  return {
    onTouchStart: (e: TouchEvent) => {
      start.current = [e.touches[0].clientX, e.touches[0].clientY]
    },
    onTouchEnd: (e: TouchEvent) => {
      if (disabled) return
      const dx = e.changedTouches[0].clientX - start.current[0],
        dy = e.changedTouches[0].clientY - start.current[1]
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) next(dx < 0 ? 1 : -1)
    },
  }
}

type SceneProps = { index: number; pq: boolean; next: (n: number) => void }
type GalleryProps = SceneProps & {
  select: (n: number) => void
  start: (kind: 'slide' | 'compare') => void
  help: () => void
}
const focusPoint = (scene: Scene) =>
  ({ '--focus-x': scene.x + '%', '--focus-y': scene.y + '%' }) as CSSProperties

export function Gallery({ index, pq, next, select, start, help }: GalleryProps) {
  const s = scenes[index]
  const tray = useRef<HTMLOListElement>(null)
  const swipe = useSwipe(next)
  useEffect(() => {
    const list = tray.current
    if (list && list.scrollWidth > list.clientWidth) {
      const li = list.children[index] as HTMLElement
      list.scrollTo({
        left: li.offsetLeft - (list.clientWidth - li.clientWidth) / 2,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
    const img = new Image()
    img.fetchPriority = 'low'
    img.src = sceneUrl(scenes[(index + 1) % scenes.length].id, pq)
  }, [index, pq])
  return (
    <main className="gallery">
      <div className="panorama" aria-hidden="true" key={s.id} style={focusPoint(s)}>
        <StageImage scene={s} pq={pq} />
      </div>
      <div className="hero" {...swipe}>
        <div className="intro">
          <div key={s.id} className="intro-copy" aria-live="polite" aria-atomic="true">
            <div className="eyebrow" lang="en">
              <span>SCENE {pad(index + 1)}</span>
              <i />
              {s.en}
            </div>
            <h1>{s.title}</h1>
            <div className="specs" lang="en">
              <b>HDR</b>
              <span>10-bit</span>
              <i />
              <span>BT.2020</span>
              <i />
              <span>
                <Sun />
                1,000 nits
              </span>
            </div>
            <p>{s.description}</p>
          </div>
          <div className="actions">
            <button className="primary" onClick={() => start('slide')}>
              <Play fill="currentColor" />
              沉浸播放
            </button>
            <button className="secondary" onClick={() => start('compare')}>
              <SplitIcon />
              SDR 对比
            </button>
          </div>
        </div>
      </div>
      <section className="shelf">
        <div className="shelf-top">
          <h2>场景库</h2>
          <span className="count">
            {pad(index + 1)}
            <em>/</em>
            {pad(scenes.length)}
          </span>
          <div className="shelf-tools">
            <button className="guide-link" onClick={help}>
              <CircleHelp />
              测试指南
            </button>
            <Pager next={next} />
          </div>
        </div>
        <ol className="tray" ref={tray}>
          {scenes.map((scene, i) => (
            <li key={scene.id}>
              <button className="thumb" aria-pressed={i === index} onClick={() => select(i)}>
                <img
                  src={'./scenes/' + scene.id + '-sm.webp'}
                  alt=""
                  style={focusPoint(scene)}
                  width="620"
                  height="296"
                />
                <span className="thumb-copy">
                  <strong>{scene.title}</strong>
                  <span>{scene.focus}</span>
                </span>
                {i === index && (
                  <span className="meter" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
function SplitIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M12 2v20" />
      <path fill="currentColor" stroke="none" d="M15 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4z" />
    </svg>
  )
}

// Keep test pixels unobscured after a short idle period. Pointer and keyboard wake the controls.
export function useControls() {
  const [hidden, hide] = useState(false)
  const timeout = useRef(0)
  function wake() {
    window.clearTimeout(timeout.current)
    hide(false)
    timeout.current = window.setTimeout(() => hide(true), 3300)
  }
  useEffect(() => {
    wake()
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h') {
        clearTimeout(timeout.current)
        hide((h) => !h)
      } else wake()
    }
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(timeout.current)
      window.removeEventListener('keydown', key)
    }
  }, [])
  return { hidden, wake }
}

type ViewProps = SceneProps & { compare: boolean; seconds: number; toggle: () => void; exit: () => void }
export function Viewer({ index, next, pq, compare, seconds, toggle, exit }: ViewProps) {
  const { hidden, wake } = useControls()
  const [playing, play] = useState(!compare)
  const [split, move] = useState(55)
  const [fit, setFit] = useState(false)
  const [progress, advance] = useState(0)
  const view = useRef<HTMLElement>(null)
  const swipe = useSwipe(next, compare)
  const s = scenes[index]
  const running = !compare && playing
  useEffect(() => {
    view.current?.focus()
  }, [])
  useEffect(() => {
    advance(0)
  }, [index])
  useEffect(() => {
    if (!running) return
    let prev = performance.now()
    const id = setInterval(() => {
      const now = performance.now()
      const delta = now - prev
      if (!document.hidden) advance((p) => p + delta / (1000 * seconds))
      prev = now
    }, 75)
    return () => clearInterval(id)
  }, [running, seconds])
  useEffect(() => {
    if (progress >= 1) {
      advance(0)
      next(1)
    }
  }, [progress, next])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === ' ' && !compare && !(e.target as Element)?.closest('button')) {
        e.preventDefault()
        play((v) => !v)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [compare, exit])
  return (
    <main
      ref={view}
      tabIndex={-1}
      className={
        'test-screen viewer' + (hidden ? ' clean' : '') + (compare ? ' comparing' : '') + (fit ? ' fit' : '')
      }
      style={{ ...focusPoint(s), '--split': split + '%' } as CSSProperties}
      onPointerMove={wake}
      onPointerDown={wake}
      onFocus={wake}
      {...swipe}
    >
      <StageImage scene={s} pq={pq} key={s.id} />
      {compare && (
        <>
          <img
            className="art reference"
            src={'./scenes/' + s.id + '-ref.webp'}
            alt="SDR 参考图"
            width="1819"
            height="865"
          />
          <div className="split-line">
            <span>
              <ChevronsLeftRight />
            </span>
          </div>
          <input
            aria-label="对比分界线"
            className="scrub"
            type="range"
            min="0"
            max="100"
            step=".5"
            value={split}
            onChange={(e) => move(Number(e.target.value))}
          />
          <div className="compare-labels">
            <span>SDR 参考</span>
            <span>{pq ? 'HDR / PQ' : 'HDR 映射预览'}</span>
          </div>
        </>
      )}
      <div className="hud hud-top">
        <button onClick={exit} className="hud-icon" aria-label="退出场景测试">
          <X />
        </button>
        <h1>
          {s.title}
          <small>{s.focus}</small>
        </h1>
        {!compare && <span className="source">{pq ? 'HDR / PQ' : 'SDR 预览'}</span>}
        <button
          className="hud-icon fit-button"
          aria-label={fit ? '放大画面' : '显示完整画面'}
          onClick={() => setFit(!fit)}
        >
          {fit ? <Expand /> : <Shrink />}
        </button>
      </div>
      <div className="hud hud-bottom">
        <button className="hud-icon" aria-label="上一场景" onClick={() => next(-1)}>
          <ArrowLeft />
        </button>
        {compare ? (
          <span className="scene-position">
            {pad(index + 1)} / {pad(scenes.length)}
          </span>
        ) : (
          <button
            className="hud-icon light"
            aria-label={running ? '暂停' : '继续播放'}
            onClick={() => play(!playing)}
          >
            {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
        )}
        <button className="hud-icon" aria-label="下一场景" onClick={() => next(1)}>
          <ArrowRight />
        </button>
        <span className="divider" />
        <button className="text-icon" onClick={toggle}>
          {compare ? (
            <>
              <ScanLine />
              单屏
            </>
          ) : (
            <>
              <Columns2 />
              对比
            </>
          )}
        </button>
      </div>
      {!compare && (
        <div className="hud progress" aria-hidden="true">
          <i style={{ transform: 'scaleX(' + Math.min(1, progress) + ')' }} />
        </div>
      )}
    </main>
  )
}
