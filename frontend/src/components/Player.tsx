import { useEffect, useRef, useState, type RefObject } from 'react'
import { AlertCircle, Play, Pause, ArrowUp, RotateCcw, ScrollText } from 'lucide-react'
import { time } from '../lib/config'
import type { Recipe } from '../services/contract'
import { Button } from './ui'

export function Player({
  video,
  recipe,
  src,
  sample,
  index,
  line,
  update,
  seek,
  reload,
  failed,
  onFail,
  follow,
  setFollow,
  focus,
}: {
  video: RefObject<HTMLVideoElement | null>
  recipe: Recipe
  src?: string | null
  sample: boolean
  index: number
  line: number
  update: (media: HTMLVideoElement) => void
  seek: (seconds: number) => void
  reload: () => void
  failed: boolean
  onFail: () => void
  follow: boolean
  setFollow: (value: boolean) => void
  focus: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const [below, setBelow] = useState(false)
  useEffect(() => {
    const el = video.current
    if (!el || failed || !src) return
    const observer = new IntersectionObserver(
      ([entry]) => setBelow(entry.boundingClientRect.bottom < 0),
      { threshold: 0 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [video, failed, src])
  const [speed, setSpeed] = useState(1)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const container = list.current
    const current = container?.children[line] as HTMLElement | undefined
    if (container && current) container.scrollTop = current.offsetTop - container.clientHeight / 3
  }, [line, focus])
  const current = recipe.steps[index]
  return (
    <>
      <div className="player panel" id="recording">
        {failed || !src ? (
          <div className="media-error">
            <AlertCircle />
            <strong>Recording unavailable</strong>
            <span>
              The link may have expired or the video format isn’t supported. You can still read the
              recipe.
            </span>
            <Button variant="outline" size="sm" onClick={reload}>
              <RotateCcw />
              Reload recording
            </Button>
          </div>
        ) : (
          <video
            ref={video}
            controls
            playsInline
            className={sample ? 'walkthrough' : ''}
            preload={sample ? 'auto' : 'metadata'}
            aria-label={sample ? 'Silent sample walkthrough' : 'Original cooking video'}
            src={src}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(e) => {
              e.currentTarget.playbackRate = speed
              update(e.currentTarget)
            }}
            onTimeUpdate={(e) => update(e.currentTarget)}
            onSeeked={(e) => update(e.currentTarget)}
            onError={onFail}
          />
        )}
        <div className="player-content">
          <div className="flex justify-between gap-2 items-center">
            <small>{sample ? 'Silent sample · Representative images' : 'Original recording'}</small>
            {src && !failed && (
              <select
                className="speed"
                aria-label="Playback speed"
                value={speed}
                onChange={(e) => {
                  const n = Number(e.target.value)
                  setSpeed(n)
                  if (video.current) video.current.playbackRate = n
                }}
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="chapters" role="group" aria-label="Cooking chapters">
            {recipe.steps.map((s, i) => (
              <button
                key={s.id}
                title={s.title}
                aria-label={'Chapter ' + s.stepNumber + ' · ' + s.title}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => seek(s.startTime)}
              >
                {s.stepNumber}
              </button>
            ))}
          </div>
          <div className="flex justify-between items-center gap-2">
            <strong>{current?.title || 'Between steps'}</strong>
            {!focus && (
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={follow}
                  onChange={(e) => setFollow(e.target.checked)}
                />
                Follow step
              </label>
            )}
          </div>
          {current?.visualCue && <p className="player-cue">{current.visualCue}</p>}
          {!focus && (
            <>
              <h3 className="flex items-center gap-2">
                <ScrollText size={18} />
                {sample ? 'Sample dialogue' : 'Original transcript'}
              </h3>
              <div className="transcript" ref={list}>
                {recipe.transcript.map((t, i) => (
                  <button
                    key={t.id}
                    className={i === line ? 'speaking' : ''}
                    aria-current={i === line ? 'true' : undefined}
                    onClick={() => seek(t.startTime)}
                  >
                    <span>
                      <Play size={11} />
                      {time(t.startTime)}
                    </span>
                    <span lang={t.language || undefined}>{t.text}</span>
                  </button>
                ))}
                {!recipe.transcript.length && <small>No transcript is available.</small>}
              </div>
            </>
          )}
        </div>
      </div>
      {below && !failed && src && (
        <div className="mini">
          <button
            aria-label={playing ? 'Pause recording' : 'Resume recording'}
            onClick={() => {
              const el = video.current
              if (!el) return
              if (el.paused) void el.play().catch(() => el.scrollIntoView({ block: 'center' }))
              else el.pause()
            }}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button onClick={() => video.current?.scrollIntoView({ block: 'center' })}>
            <span>{current?.title || 'Back to video'}</span>
            <ArrowUp />
          </button>
        </div>
      )}
    </>
  )
}
