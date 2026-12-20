import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bookmark,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Languages,
  Printer,
  RotateCcw,
  Upload,
  Video,
  X,
} from 'lucide-react'
import { Button, Empty, Loading } from '../components/ui'
import { Ingredients } from '../components/Ingredients'
import { RecipeStep } from '../components/RecipeStep'
import { Player } from '../components/Player'
import { atTime, validId } from '../lib/config'
import { useStore } from '../lib/store'
import { serviceFor } from '../services/api'
import { isSample } from '../services/mockApi'
import { RequestError, friendly, type RecipeResult } from '../services/contract'
import './recipe.css'

export default function Recipe() {
  const { id = '' } = useParams()
  const query = useQuery({
    queryKey: ['recipe', id],
    queryFn: ({ signal }) => serviceFor(id).recipe(id, signal),
    enabled: validId(id),
    staleTime: Infinity,
    gcTime: 0,
  })
  if (!validId(id))
    return <Empty title="Invalid recipe link">Check the address or start another recipe.</Empty>
  if (!query.data && query.isError)
    return (
      <Empty
        title="Recipe unavailable"
        retry={
          query.error instanceof RequestError && query.error.expired
            ? undefined
            : () => void query.refetch()
        }
      >
        {friendly(query.error)}
      </Empty>
    )
  if (!query.data) return <Loading />
  return (
    <Cookbook
      key={id}
      data={query.data}
      reload={async () => {
        const result = await query.refetch()
        return result.isSuccess
      }}
    />
  )
}

const languages = new Intl.DisplayNames('en', { type: 'language' })
function language(code: string) {
  try {
    return languages.of(code.split('-')[0]) || code
  } catch {
    return code
  }
}
function Cookbook({ data, reload }: { data: RecipeResult; reload: () => Promise<boolean> }) {
  const { recipe, sessionId: id, videoUrl } = data
  const demo = isSample(id)
  const { steps, transcript } = recipe
  const [params] = useSearchParams()
  const requested = Number(params.get('t'))
  const initial =
    Number.isFinite(requested) && requested > 0 && requested < steps[steps.length - 1].endTime
      ? requested
      : 0
  const video = useRef<HTMLVideoElement>(null)
  const [position, setPosition] = useState({ step: 0, line: 0 })
  const { step: index, line } = position
  const [dadi, setDadi] = useState(false)
  const [follow, setFollow] = useState(false)
  const [focus, setFocus] = useState(false)
  const [completed, setCompleted] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  const [message, setMessage] = useState('')
  const stopAt = useRef<number | null>(null)
  const saved = useStore((s) => s.saved.some((book) => book.id === id))
  const toggle = useStore((s) => s.toggle)
  const storageError = useStore((s) => s.storageError)
  const cook = recipe.cookName || 'the cook'
  const selected = Math.max(0, index)

  function sync(seconds: number) {
    const step = atTime(steps, seconds),
      line = atTime(transcript, seconds)
    setPosition((old) => (old.step === step && old.line === line ? old : { step, line }))
  }
  function update(el: HTMLVideoElement) {
    if (stopAt.current !== null && el.currentTime >= stopAt.current) {
      const end = stopAt.current
      stopAt.current = null
      if (el.currentTime - end < 0.5 && !el.seeking) {
        el.pause()
        el.currentTime = Math.max(0, end - 0.08)
        sync(el.currentTime)
        return
      }
    }
    sync(el.ended ? Math.max(0, el.duration - 0.01) : el.currentTime)
  }
  function seek(seconds: number, end?: number) {
    const el = video.current
    if (!el || failed) {
      document.getElementById('recording')?.scrollIntoView({ block: 'center' })
      setMessage('Reload the recording to play this moment.')
      return
    }
    if (seconds >= el.duration) {
      setMessage('This timestamp is outside the recording.')
      return
    }
    setMessage('')
    stopAt.current = end ?? null
    el.currentTime = seconds
    sync(seconds)
    void el.play().catch((e) => {
      if (e.name !== 'AbortError') setMessage('Press play on the recording to resume.')
    })
  }
  useEffect(() => {
    if (initial > 0 && video.current) video.current.currentTime = initial
  }, [initial])
  useEffect(() => {
    if (follow && !focus && index >= 0)
      document
        .getElementById('step-' + steps[index].stepNumber)
        ?.scrollIntoView({ block: 'nearest' })
  }, [index, follow, focus, steps])
  function move(i: number) {
    const s = steps[i]
    stopAt.current = null
    video.current?.pause()
    if (video.current) video.current.currentTime = s.startTime
    sync(s.startTime)
  }
  const mode = (value: boolean) => (
    <button aria-pressed={value === dadi} onClick={() => setDadi(value)}>
      {value ? 'Dadi Mode' : 'Beginner Mode'}
    </button>
  )
  return (
    <div className={'wrap cookbook ' + (focus ? 'cooking' : '')}>
      <div className="recipe-intro">
        <div>
          <div className="overline">
            <Video />
            {demo ? 'Sample recipe' : 'Family recipe'}
          </div>
          <h1>{recipe.title}</h1>
          <p>{recipe.description}</p>
          <div className="metadata">
            {recipe.cookName && (
              <span>
                <ChefHat />
                {recipe.cookName}
              </span>
            )}
            {!!recipe.originalLanguages.length && (
              <span>
                <Languages />
                {recipe.originalLanguages.map(language).join(' & ')}
              </span>
            )}
            {recipe.prepTime && <span>Prep {recipe.prepTime}</span>}
            {recipe.cookTime && <span>Cook {recipe.cookTime}</span>}
            {recipe.servings && <span>Serves {recipe.servings}</span>}
          </div>
        </div>
        <div className="actions">
          <Button
            size="sm"
            variant="outline"
            aria-pressed={saved}
            onClick={() =>
              toggle({
                id,
                title: recipe.title,
                cook: recipe.cookName || undefined,
                date: Date.now(),
              })
            }
          >
            <Bookmark fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Saved' : 'Save'}
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </Button>
          <Button size="sm" asChild variant="plain">
            <Link to="/upload">
              <Upload />
              Upload another video
            </Link>
          </Button>
        </div>
      </div>
      {storageError && (
        <p role="status">Browser storage is unavailable. Changes are in memory only.</p>
      )}
      {message && (
        <p className="notice" role="alert">
          {message}
        </p>
      )}
      <div className="recipe-bar">
        <div className="segmented">
          {mode(false)}
          {mode(true)}
        </div>
        <Button
          size="sm"
          variant={focus ? 'primary' : 'outline'}
          onClick={() => {
            setFocus(!focus)
            if (index < 0) move(0)
            window.scrollTo(0, 0)
          }}
        >
          {focus ? <X /> : <ChefHat />}
          {focus ? 'Exit cooking mode' : 'Cooking mode'}
        </Button>
      </div>
      <div className="workspace">
        <Player
          video={video}
          recipe={recipe}
          src={videoUrl}
          sample={demo}
          index={index}
          line={line}
          seek={seek}
          update={update}
          reload={async () => {
            setMessage('Refreshing recording…')
            const ok = await reload()
            setMessage(ok ? '' : 'Couldn’t refresh this recording. Please retry.')
            if (ok) setFailed(false)
          }}
          failed={failed}
          onFail={() => setFailed(true)}
          follow={follow}
          setFollow={setFollow}
          focus={focus}
        />
        <div className="method">
          <Ingredients recipe={recipe} dadi={dadi} seek={seek} />
          <div className="flex items-center justify-between gap-3 my-6">
            <h2>{focus ? 'Step ' + (selected + 1) + ' of ' + steps.length : 'Method'}</h2>
            <small>
              {completed.length} of {steps.length} completed
            </small>
          </div>
          {steps.map((s, i) => (
            <div key={s.id} className={focus && i !== selected ? 'other-step' : ''}>
              <RecipeStep
                step={s}
                active={i === index}
                dadi={dadi}
                done={completed.includes(s.id)}
                toggle={() =>
                  setCompleted(
                    completed.includes(s.id)
                      ? completed.filter((value) => value !== s.id)
                      : [...completed, s.id],
                  )
                }
                seek={seek}
                cook={cook}
                watch={() => seek(s.startTime, s.endTime)}
              />
            </div>
          ))}
          {focus && (
            <div className="cook-nav">
              <Button
                size="sm"
                variant="outline"
                disabled={!selected}
                onClick={() => move(selected - 1)}
              >
                <ChevronLeft />
                Previous
              </Button>
              <Button
                size="sm"
                variant="plain"
                onClick={() => seek(steps[selected].startTime, steps[selected].endTime)}
              >
                <RotateCcw />
                Replay
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  selected === steps.length - 1 ? setFocus(false) : move(selected + 1)
                }
              >
                {selected === steps.length - 1 ? 'Finish' : 'Next'}
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
