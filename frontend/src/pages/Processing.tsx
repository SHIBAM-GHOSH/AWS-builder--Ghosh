import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, LoaderCircle, AudioLines, TriangleAlert } from 'lucide-react'
import { Button, Empty, Loading } from '../components/ui'
import { validId } from '../lib/config'
import { useStore } from '../lib/store'
import { RequestError, stages, friendly, type Stage, type Status } from '../services/contract'
import { serviceFor } from '../services/api'
import { isSample } from '../services/mockApi'
import './flow.css'

const messages: Record<Stage, string> = {
  CREATED: 'Preparing your session',
  UPLOADING: 'Uploading your cooking video',
  TRANSCRIBING: 'Listening to the original instructions',
  ANALYZING: 'Observing ingredients and cooking actions',
  ALIGNING: 'Matching words with gestures',
  GENERATING: 'Writing your step-by-step recipe',
  VALIDATING: 'Checking measurements and missing details',
  COMPLETED: 'Your family recipe is ready',
  FAILED: 'Processing stopped',
}
function Preview({ file, status, demo }: { file?: File; status: Status; demo: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!file || !ref.current) return
    const url = URL.createObjectURL(file)
    ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  if (!failed && file)
    return (
      <video
        aria-label="Selected recording"
        controls
        playsInline
        ref={ref}
        onError={() => setFailed(true)}
      />
    )
  if (!failed && (demo || status.thumbnailUrl))
    return (
      <img
        alt={demo ? 'Sample gajar ka halwa' : 'Cooking video preview'}
        src={demo ? '/images/step-6.webp' : status.thumbnailUrl!}
        onError={() => setFailed(true)}
      />
    )
  return (
    <div className="cloud">
      <AudioLines />
    </div>
  )
}

export default function Processing() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const preview = useStore((s) => (s.preview?.id === id ? s.preview : undefined))

  const [slow, setSlow] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState('')
  const pending = useRef<AbortController | null>(null)
  const demo = isSample(id)
  const service = serviceFor(id)
  const query = useQuery({
    queryKey: ['processing', id],
    enabled: validId(id),
    queryFn: ({ signal }) => service.status(id, signal),
    refetchInterval: (q) => {
      if (q.state.error instanceof RequestError && q.state.error.expired) return false
      return ['COMPLETED', 'FAILED'].includes(q.state.data?.status ?? '')
        ? false
        : demo
          ? 3000
          : 4000
    },
    gcTime: 0,
  })
  const { data, error } = query
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 120000)
    return () => {
      window.clearTimeout(timer)
      pending.current?.abort()
    }
  }, [id])
  useEffect(() => {
    if (data?.status !== 'COMPLETED') return
    const timer = window.setTimeout(() => navigate('/recipe/' + id, { replace: true }), 850)
    return () => clearTimeout(timer)
  }, [data?.status, navigate, id])
  async function retry() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setRetrying(true)
    setRetryError('')
    try {
      const result = await service.process(id, controller.signal)
      if (result.sessionId !== id) navigate('/processing/' + result.sessionId, { replace: true })
      else await query.refetch()
    } catch (e) {
      setRetryError(friendly(e))
    } finally {
      setRetrying(false)
      pending.current = null
    }
  }
  if (!validId(id))
    return <Empty title="Invalid session link">Check your address and try again.</Empty>
  if (error instanceof RequestError && error.expired)
    return <Empty title="Session unavailable">{friendly(error)}</Empty>
  if (!data)
    return error ? (
      <Empty title="Waiting for a connection" retry={() => void query.refetch()}>
        {friendly(error)} We’ll keep trying.
      </Empty>
    ) : (
      <Loading />
    )
  const current = stages.indexOf(data.status)
  const failed = data.status === 'FAILED'
  return (
    <section className="wrap flow">
      <div className="flow-heading">
        {demo && <div className="overline mb-3">Demo mode · Simulated processing</div>}
        <h1>
          Turning memories into <em>a recipe.</em>
        </h1>
      </div>
      <div className="processing panel">
        <div className="processing-media">
          <Preview file={preview?.file} status={data} demo={demo} />
          <h2>{preview?.title || data.recipeName || 'Your recording'}</h2>
          <p>
            {demo
              ? 'This demonstration uses the sample halwa recipe. No personal video is analysed.'
              : 'You can return to this page to check the status of your session.'}
          </p>
          <details>
            <summary>
              <AudioLines size={19} />
              Agent activity
              <ChevronDown size={16} />
            </summary>
            {data.activities.length ? (
              data.activities.map((item) => (
                <div key={item.id} className="activity">
                  {item.tool && <strong>{item.tool} · </strong>}
                  {item.message}
                  {item.status && <small> · {item.status.toLowerCase()}</small>}
                </div>
              ))
            ) : (
              <small>No activity reported yet.</small>
            )}
          </details>
        </div>
        <div>
          <div className="sr-only" role="status">
            {messages[data.status]}
          </div>
          {failed ? (
            <div role="alert" className="grid gap-4">
              <TriangleAlert className="error" />
              <h2>{messages.FAILED}</h2>
              <p>
                {/transcrib|transcript/i.test(data.error || '')
                  ? 'We couldn’t transcribe the recording. Try a clip with clearer speech or retry.'
                  : 'We couldn’t finish the recipe. Retry processing or upload another recording.'}
              </p>
              {retryError && <p className="error">{retryError}</p>}
              <Button onClick={retry} disabled={retrying}>
                Retry processing
              </Button>
              <Link className="text-link" to="/upload">
                Choose another video
              </Link>
            </div>
          ) : (
            <>
              <ol>
                {stages.slice(0, -1).map((stage, i) => {
                  const done = i < current || data.status === 'COMPLETED'
                  return (
                    <li
                      key={stage}
                      className={done ? 'passed' : i === current ? 'now' : ''}
                      aria-current={i === current ? 'step' : undefined}
                    >
                      <span>
                        {done ? (
                          <Check />
                        ) : i === current ? (
                          <LoaderCircle className="animate-spin" />
                        ) : (
                          i + 1
                        )}
                      </span>
                      {messages[stage]}
                    </li>
                  )
                })}
              </ol>
              {data.progress != null && (
                <progress aria-label="Recipe progress" max="100" value={data.progress} />
              )}
              {slow && (
                <p className="notice">
                  This is taking longer than usual. Keep this link to resume later.
                </p>
              )}
            </>
          )}
          {error && (
            <div role="alert" className="notice">
              {friendly(error)}{' '}
              <button className="text-link" onClick={() => void query.refetch()}>
                Reconnect
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
