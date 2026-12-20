import { sample } from '../mocks/sample'
import { RequestError, type Api, type Stage, type Status } from './contract'
const sequence: Stage[] = [
  'TRANSCRIBING',
  'ANALYZING',
  'ALIGNING',
  'GENERATING',
  'VALIDATING',
  'COMPLETED',
]
const messages = [
  'Retrieved Hindi and Hinglish transcript segments',
  'Inspected the colour of the roasted carrots',
  'Matched the milk pour with its timestamp',
  'Flagged “thoda sa ghee” for clarification',
  'Checked six steps against the sample timeline',
]
export const mockId = () => 'sample-' + Date.now().toString(36)
export const isSample = (id: string) => id === 'demo' || /^sample-[a-z0-9]{8,10}$/.test(id)
export function simulatedStatus(sessionId: string, now = Date.now()): Status {
  if (!isSample(sessionId))
    throw new RequestError('This demo session is unavailable. Try the sample recipe.', true)
  const start = parseInt(sessionId.slice(7), 36)
  const index =
    sessionId === 'demo' ? 5 : Math.min(5, Math.max(0, Math.floor((now - start) / 3000)))
  return {
    sessionId,
    status: sequence[index],
    recipeName: sample.title,
    activities: messages
      .slice(0, index)
      .map((message, i) => ({ id: String(i), message, status: 'COMPLETED' })),
  }
}
export const mockApi: Api = {
  async create() {
    return { sessionId: mockId(), status: 'CREATED', activities: [] }
  },
  async target() {
    return { method: 'PUT', uploadUrl: '', headers: {} }
  },
  async upload(_target, _file, progress, signal) {
    await new Promise<void>((resolve, reject) => {
      signal.throwIfAborted()
      let n = 0
      const timer = setInterval(() => {
        progress((n += 10))
        if (n >= 100) {
          clearInterval(timer)
          resolve()
        }
      }, 140)
      signal.addEventListener(
        'abort',
        () => {
          clearInterval(timer)
          reject(signal.reason)
        },
        { once: true },
      )
    })
  },
  async process() {
    return simulatedStatus(mockId())
  },
  async status(id) {
    return simulatedStatus(id)
  },
  async recipe(id) {
    simulatedStatus(id)
    return {
      sessionId: id,
      status: 'COMPLETED',
      videoUrl: '/videos/walkthrough.mp4',
      recipe: sample,
    }
  },
}
