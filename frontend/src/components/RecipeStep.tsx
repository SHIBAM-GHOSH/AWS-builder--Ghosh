import { Check, Eye, Play, Image as Photo, Clock3 } from 'lucide-react'
import { useState } from 'react'
import type { Step } from '../services/contract'
import { time } from '../lib/config'
import { Badge } from './Ingredients'
export function RecipeStep({
  step: s,
  active,
  done,
  toggle,
  dadi,
  seek,
  cook,
  watch,
}: {
  step: Step
  active: boolean
  done: boolean
  toggle: () => void
  dadi: boolean
  seek: (seconds: number) => void
  cook: string
  watch: () => void
}) {
  const [failed, setFailed] = useState(false)
  const hasImage = s.imageUrl && !failed
  const moment = s.frameTimestamp ?? s.startTime
  return (
    <article
      onClick={(event) => {
        if (
          !(event.target as Element).closest('button,label,input') &&
          !window.getSelection()?.toString()
        )
          watch()
      }}
      id={'step-' + s.stepNumber}
      className={'step panel ' + (active ? 'active ' : '') + (done ? 'done' : '')}
      aria-current={active ? 'step' : undefined}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="overline">
          {done && <Check />} Step {String(s.stepNumber).padStart(2, '0')}
        </span>
        <button className="timestamp" onClick={watch}>
          <Clock3 />
          {time(s.startTime)} – {time(s.endTime)}
        </button>
      </div>
      <h3>
        <button onClick={watch} className="text-left">
          {s.title}
        </button>
      </h3>
      <div className={'directions ' + (dadi ? 'original-first' : '')}>
        <p>{s.instructions}</p>
        {s.originalSpeech && (
          <div>
            <small>What {cook} said</small>
            <blockquote className="quote" lang="hi">
              “{s.originalSpeech}”
            </blockquote>
          </div>
        )}
      </div>
      <div className="cue">
        <div>
          <b>
            <Eye size={17} />
            What to look for
          </b>
          <p>{s.visualCue || 'No visual cue was provided for this step.'}</p>
        </div>
        <button
          className={hasImage ? 'frame' : 'timestamp'}
          onClick={() => seek(moment)}
          aria-label={'View evidence at ' + time(moment)}
        >
          {hasImage ? (
            <img
              loading="lazy"
              src={s.imageUrl!}
              onError={() => setFailed(true)}
              alt={s.visualCue || s.title}
            />
          ) : (
            <Photo size={16} />
          )}
          <span>
            <Play size={12} fill="currentColor" />
            {time(moment)}
          </span>
        </button>
      </div>
      <div className="flex gap-2 flex-wrap items-center">
        <Badge value={s.confidence} />
        {s.confidence === 'UNCERTAIN' && (
          <small>Review this moment with {cook} to confirm the instruction.</small>
        )}
      </div>
      <div className="step-actions">
        <button className="text-link" onClick={watch}>
          <Play size={16} />
          Watch this step
        </button>
        <label className="flex gap-2 items-center">
          <input type="checkbox" checked={done} onChange={toggle} />
          {done ? 'Completed' : 'Mark complete'}
        </label>
      </div>
    </article>
  )
}
