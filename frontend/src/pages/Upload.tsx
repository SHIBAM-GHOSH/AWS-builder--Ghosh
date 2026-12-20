import { useState, useEffect, useRef, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  UploadCloud,
  Clapperboard,
  Info,
  Replace,
  Trash2,
  Play,
  RotateCcw,
} from 'lucide-react'
import { config, time, validateDuration, validateFile } from '../lib/config'
import { useStore } from '../lib/store'
import { Button } from '../components/ui'
import { api } from '../services/api'
import { mockId } from '../services/mockApi'
import { friendly, type CreateSession } from '../services/contract'
import './flow.css'

function VideoPreview({
  file,
  ready,
  invalid,
}: {
  file: File
  ready: (n: number) => void
  invalid: (message: string) => void
}) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    const el = ref.current!
    el.src = url
    return () => {
      URL.revokeObjectURL(url)
    }
  }, [file])
  return (
    <video
      ref={ref}
      aria-label="Selected video"
      controls
      playsInline
      preload="auto"
      onLoadedData={(e) => {
        const el = e.currentTarget
        const error = validateDuration(el.duration)
        if (error || !el.videoWidth)
          invalid(error || 'We couldn’t find a video track. Choose a playable MP4.')
        else ready(el.duration)
      }}
      onError={() =>
        invalid('This video couldn’t play in your browser. Try an MP4 with H.264 video.')
      }
    />
  )
}

export default function Upload() {
  const [file, setFile] = useState<File>()
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [consent, setConsent] = useState(false)
  const [stage, setStage] = useState('')
  const [progress, setProgress] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const setPreview = useStore((s) => s.setPreview)
  const busy = !!stage
  useEffect(() => () => controller.current?.abort(), [])
  function clear(reason = '') {
    setFile(undefined)
    setDuration(0)
    setError(reason)
    setConsent(false)
    setProgress(0)
  }
  function choose(files: FileList | null) {
    if (controller.current || !files?.length) return
    const invalid = files.length !== 1 ? 'Choose one recording at a time.' : validateFile(files[0])
    clear(invalid)
    if (!invalid) setFile(files[0])
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (controller.current || !duration || !file || !consent) return
    const fields = new FormData(event.currentTarget)
    const details: CreateSession = {
      recipeName: String(fields.get('title')).trim(),
      cookName: String(fields.get('cook')).trim(),
      spokenLanguage: fields.get('language') as CreateSession['spokenLanguage'],
      outputLanguage: fields.get('output') === 'hi' ? 'hi' : 'en',
      fileName: file.name,
      fileSize: file.size,
      contentType: 'video/mp4',
    }
    const current = new AbortController()
    controller.current = current
    const { signal } = current
    setError('')
    setStage('Preparing upload')
    setProgress(0)
    try {
      const session = await api.create(details, signal)
      const target = await api.target(session.sessionId, signal)
      signal.throwIfAborted()
      setStage(config.mock ? 'Simulating upload' : 'Uploading your cooking video')
      await api.upload(
        target,
        file,
        (n) => {
          if (!signal.aborted) setProgress(n)
        },
        signal,
      )
      signal.throwIfAborted()
      setStage('Starting processing')
      const { sessionId } = await api.process(session.sessionId, signal)
      signal.throwIfAborted()
      setPreview({ id: sessionId, file, title: details.recipeName })
      navigate('/processing/' + sessionId)
    } catch (e) {
      setError(signal.aborted ? 'Upload cancelled. Your video is still selected.' : friendly(e))
    } finally {
      controller.current = null
      setStage('')
    }
  }
  return (
    <section className="wrap flow">
      <div className="flow-heading">
        <h1>
          Every recipe starts with <em>a story.</em>
        </h1>
        <p>Upload a cooking video and let us turn it into a recipe you can keep forever.</p>
      </div>
      {config.mock && (
        <div className="notice demo">
          <Info size={20} />
          <div>
            <strong>Demo mode</strong> · Your video stays in this browser. We’ll simulate the upload
            and show a sample halwa recipe. No AI analysis runs.
          </div>
        </div>
      )}
      <form className="upload-grid panel" onSubmit={submit}>
        <div className="picker">
          <input
            hidden
            type="file"
            ref={fileInput}
            accept=".mp4,video/mp4"
            aria-label="Cooking video"
            onChange={(e) => {
              choose(e.target.files)
              e.target.value = ''
            }}
            disabled={busy}
          />
          {file ? (
            <div className="selected">
              <VideoPreview file={file} ready={setDuration} invalid={clear} />
              <strong>{file.name}</strong>
              <small>
                {(file.size / 1e6).toFixed(2)} MB · {duration ? time(duration) : 'Checking video…'}
              </small>
              <div className="flex flex-wrap gap-3 justify-center">
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  variant="outline"
                  onClick={() => fileInput.current?.click()}
                >
                  <Replace />
                  Replace
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  variant="plain"
                  onClick={() => clear()}
                >
                  <Trash2 />
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={'drop ' + (drag ? 'drag' : '')}
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDrag(false)
                choose(e.dataTransfer.files)
              }}
            >
              <div className="cloud">
                <UploadCloud size={35} />
              </div>
              <h2>Drop your video here</h2>
              <small>
                One MP4 · Up to {config.maxMB} MB · {config.maxSeconds} seconds max
              </small>
              <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                Browse files
              </Button>
            </div>
          )}
          {error && (
            <p role="alert" className="error mt-3">
              {error}
            </p>
          )}
        </div>
        <div className="form-fields">
          <fieldset disabled={busy}>
            <legend>
              Recipe details <small>Optional</small>
            </legend>
            <label>
              Recipe name
              <input name="title" maxLength={100} placeholder="Gajar Ka Halwa" />
            </label>
            <label>
              Cook’s name
              <input name="cook" maxLength={80} placeholder="Dadi" />
            </label>
            <div className="flex gap-3">
              <label>
                Spoken language
                <select name="language">
                  <option value="auto">Auto</option>
                  <option value="hi">Hindi</option>
                  <option value="en">English</option>
                </select>
              </label>
              <label>
                Recipe language
                <select name="output">
                  <option value="en">English</option>
                  {!config.mock && config.hindi && <option value="hi">Hindi</option>}
                </select>
              </label>
            </div>
            <label className="consent">
              <input
                type="checkbox"
                checked={consent}
                required
                onChange={(e) => setConsent(e.target.checked)}
              />
              I have permission to process this recording.
            </label>
          </fieldset>
          {busy ? (
            <div role="status">
              <div className="flex justify-between">
                <span>{stage}</span>
                <span>{progress}%</span>
              </div>
              <progress max={100} value={progress} />
              {stage !== 'Starting processing' && (
                <Button
                  variant="plain"
                  size="sm"
                  type="button"
                  onClick={() => controller.current?.abort()}
                >
                  Cancel upload
                </Button>
              )}
            </div>
          ) : (
            <Button className="w-full" disabled={!duration || !consent}>
              {error && duration ? (
                <>
                  <RotateCcw />
                  Retry upload
                </>
              ) : (
                <>
                  Generate my recipe
                  <ArrowRight />
                </>
              )}
            </Button>
          )}
          <small className="privacy">
            <Clapperboard size={17} />
            {config.mock
              ? 'In live mode, your video is uploaded for AI processing.'
              : 'Your recording will be uploaded for AI processing to extract instructions, ingredients and visual cues.'}
          </small>
        </div>
      </form>
      {!busy && (
        <div className="text-center mt-6">
          <Button variant="plain" onClick={() => navigate('/processing/' + mockId())}>
            <Play />
            Try a sample video
          </Button>
        </div>
      )}
    </section>
  )
}
