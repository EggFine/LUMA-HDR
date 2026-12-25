import { useEffect, useRef, useState } from 'react'
import { Download, FileVideo, Info, Play, Monitor, FolderOpen } from 'lucide-react'
import { fileUrl } from './data'
import { describe, inspectMovie, type VideoInfo } from './mp4'
import { useDecoders } from './display'

const sources = [
  {
    id: 'dv81',
    name: 'Dolby Vision',
    detail: 'Profile 8.1 · HEVC',
    label: 'Dolby Vision 8.1',
    signal: 'HEVC · 10-bit · PQ · RPU',
    res: '3840 × 2160',
  },
  {
    id: 'hdr10',
    name: 'HDR10',
    detail: '对照版 · HEVC',
    label: 'HEVC Main 10',
    signal: 'HEVC · 10-bit · PQ',
    res: '3840 × 2160',
  },
  {
    id: 'av1',
    name: 'HDR 兼容版',
    detail: '1080p · AV1',
    label: 'AV1 Main 10',
    signal: 'AV1 · 10-bit · PQ',
    res: '1920 × 1080',
  },
] as const
type Local = { name: string; url: string; meta?: VideoInfo; done: boolean }
const shots = ['流金', '蓝焰', '光谱']
const stamp = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s) % 60).padStart(2, '0')

export function Dolby({ inspect }: { inspect: () => void }) {
  const [variant, select] = useState(0)
  const [local, loadLocal] = useState<Local | null>(null)
  const [state, setState] = useState<'ready' | 'playing' | 'paused' | 'error' | 'loading'>('ready')
  const [stats, setStats] = useState({ size: '', dropped: 0, frames: 0, current: 0 })
  const [loop, repeat] = useState(true)
  const video = useRef<HTMLVideoElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const resume = useRef({ time: 0, play: false })
  const codecs = useDecoders()
  const source = sources[variant]
  const url = local?.url ?? fileUrl(source.id)
  const failed = state === 'error'
  function read() {
    const v = video.current
    if (!v) return
    const q = v.getVideoPlaybackQuality?.()
    setStats({
      size: v.videoWidth ? v.videoWidth + ' × ' + v.videoHeight : '',
      dropped: q?.droppedVideoFrames ?? 0,
      frames: q?.totalVideoFrames ?? 0,
      current: v.currentTime,
    })
  }
  useEffect(() => {
    const localUrl = local?.url
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl)
    }
  }, [local?.url])
  function openFile(file: File) {
    const url = URL.createObjectURL(file)
    resume.current = { time: 0, play: true }
    loadLocal({ name: file.name, url, done: false })
    inspectMovie(file)
      .catch(() => undefined)
      .then((meta) => loadLocal((now) => (now?.url === url ? { ...now, meta, done: true } : now)))
    reset()
  }
  function reset() {
    setState('loading')
    setStats({ size: '', frames: 0, dropped: 0, current: 0 })
  }
  function change(i: number) {
    if (!local && variant === i) return
    const v = video.current
    resume.current = {
      time: !local && v && !failed ? v.currentTime : 0,
      play: failed || (!local && !!v && !v.paused),
    }
    select(i)
    loadLocal(null)
    reset()
  }
  function start() {
    const v = video.current
    if (!v) return
    void v.play().catch((e) => {
      if (e.name === 'NotAllowedError') setState('ready')
    })
  }
  function loaded() {
    const v = video.current
    if (!v) return
    if (resume.current.time > 0 && resume.current.time < v.duration) v.currentTime = resume.current.time
    read()
    if (resume.current.play) start()
    else setState('ready')
  }
  const running = state === 'playing'
  return (
    <main className="lab dolby">
      <div className="lab-heading">
        <div>
          <div className="eyebrow">
            <span>VIDEO TEST</span>
            <i />
            DOLBY VISION / HDR10
          </div>
          <h1>杜比视界</h1>
        </div>
        <button className="secondary mini" onClick={inspect}>
          <Monitor />
          设备检测
        </button>
      </div>
      <div className="cinema">
        <section>
          <div className="screen">
            <video
              key={url}
              ref={video}
              src={url}
              width="3840"
              height="2160"
              poster={local ? undefined : './media/poster.jpg'}
              preload="metadata"
              onLoadedMetadata={loaded}
              onPlay={() => setState('loading')}
              onPlaying={() => setState('playing')}
              onPause={() => {
                if (!video.current?.error) setState('paused')
              }}
              onTimeUpdate={read}
              onError={() => setState('error')}
              controls={!failed}
              playsInline
              muted={!local}
              loop={loop}
              aria-label={local?.name ?? '原创无声测试片，金色粒子、蓝色光丝与光谱漩涡依次运动'}
            />
            {state === 'ready' && !stats.frames && (
              <button className="movie-start" aria-label="播放影片" onClick={start}>
                <Play fill="currentColor" />
              </button>
            )}
            {failed && (
              <div className="error">
                <Info />
                <strong>浏览器未能播放此片源</strong>
                <p>
                  {local
                    ? '请检查文件格式与解码器。文件仍保留在本机。'
                    : variant !== 2
                      ? '可下载原片用支持 HEVC 的播放器测试，或切换至 AV1。'
                      : '请使用支持 10 位 AV1 的浏览器，或下载原片播放。'}
                </p>
                {(local || variant !== 2) && (
                  <button className="secondary mini" onClick={() => change(2)}>
                    播放 HDR 兼容版
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="live-stats">
            <span>
              <span className={'led ' + (running ? 'green' : '')} />
              {
                {
                  ready: '待播放',
                  paused: '已暂停',
                  playing: '播放中',
                  error: '播放失败',
                  loading: '载入中',
                }[state]
              }
            </span>
            <span>{stats.size || (local ? '—' : source.res)}</span>
            <span>{local ? stamp(stats.current) : '24 fps'}</span>
            <span>
              丢帧 {stats.dropped} / {stats.frames}
            </span>
          </div>
          {!local && (
            <div className="chapters">
              {shots.map((s, i) => (
                <button
                  aria-pressed={Math.floor(stats.current / 5) === i}
                  key={s}
                  disabled={failed}
                  onClick={() => {
                    if (video.current) {
                      video.current.currentTime = i * 5
                      start()
                    }
                  }}
                >
                  <small>{stamp(i * 5)}</small>
                  {s}
                </button>
              ))}
            </div>
          )}
          {local && (
            <div className="local-file">
              <FileVideo />
              <div>
                <strong>{local.name}</strong>
                <p>
                  {!local.done
                    ? '正在读取视频信息'
                    : local.meta
                      ? describe(local.meta)
                      : '未找到可识别的 MP4 视频配置，仍可尝试播放。'}
                </p>
              </div>
            </div>
          )}
        </section>
        <aside>
          <h2>选择片源</h2>
          <div className="sources">
            {sources.map((s, i) => (
              <button key={s.id} aria-pressed={!local && variant === i} onClick={() => change(i)}>
                <i />
                <b>{s.name}</b>
                <span>{s.detail}</span>
              </button>
            ))}
          </div>
          <div className="setting-line">
            <label htmlFor="loop">循环播放</label>
            <input
              type="checkbox"
              id="loop"
              className="switch"
              checked={loop}
              onChange={(e) => repeat(e.target.checked)}
            />
          </div>
          {!local && (
            <dl className="stats">
              <div>
                <dt>源信号</dt>
                <dd>{source.signal}</dd>
              </div>
              <div>
                <dt>{variant === 0 ? '杜比解码探测' : '解码探测'}</dt>
                <dd>{codecs[source.label] ?? '检测中'}</dd>
              </div>
            </dl>
          )}
          <div className="files">
            <button className="secondary mini" onClick={() => input.current?.click()}>
              <FolderOpen />
              本地视频
            </button>
            {!local && (
              <a className="secondary mini" href={url} download>
                <Download />
                下载原片
              </a>
            )}
          </div>
          <input
            ref={input}
            type="file"
            hidden
            accept="video/*,.mov,.m4v,.mkv"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) openFile(file)
              e.target.value = ''
            }}
          />
          <p className="note">
            {local
              ? '本地文件仅在浏览器内读取。文件标记不能证明设备进入了对应显示模式。'
              : '两条 4K 片源使用同一画面。切换时保留进度，比较三个镜头的高光和暗部变化。'}
          </p>
        </aside>
      </div>
      <div className="callout">
        <Info />
        <p>
          Profile 8.1 可回退到 HDR10。即使视频播放流畅，也请通过电视或显示器的信号信息确认 Dolby Vision
          是否生效。内置样片为自行编码的测试素材，未经杜比认证。
        </p>
      </div>
    </main>
  )
}
