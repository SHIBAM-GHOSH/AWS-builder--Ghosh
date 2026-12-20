import axios from 'axios'
import { z } from 'zod'
import { config } from '../lib/config'
import { RequestError, recipeResponse, statusResponse, uploadResponse, type Api } from './contract'

const sessions = '/sessions'
const route = (id: string) => sessions + '/' + encodeURIComponent(id)
export const endpoints = {
  create: sessions,
  status: route,
  recipe: (id: string) => route(id) + '/recipe',
  target: (id: string) => route(id) + '/upload-url',
  process: (id: string) => route(id) + '/process',
}
const api = axios.create({ baseURL: config.base, timeout: 20000 })
const storage = axios.create({ withCredentials: false, withXSRFToken: false, timeout: 600000 })
export async function request<T>(
  response: Promise<{ data: unknown }>,
  schema: z.ZodType<T>,
  id?: string,
): Promise<T> {
  try {
    const parsed = schema.safeParse((await response).data)
    if (!parsed.success || (id && (parsed.data as { sessionId: string }).sessionId !== id))
      throw new RequestError('The server sent an incomplete or unknown response. Please retry.')
    return parsed.data
  } catch (e) {
    if (axios.isAxiosError(e)) {
      const code = e.response?.status
      if (code === 404 || code === 410)
        throw new RequestError(
          'This session or recipe is missing or has expired. Start a new upload.',
          true,
        )
      if (code === 403 || code === 401)
        throw new RequestError('Access to this recording was denied. Check your session and retry.')
      throw new RequestError(
        code
          ? 'The recipe service is unavailable. Please retry shortly.'
          : 'The recipe service could not be reached. Check your connection and try again.',
      )
    }
    throw e
  }
}
export const liveApi: Api = {
  create: (body, signal) => request(api.post(endpoints.create, body, { signal }), statusResponse),
  target: (id, signal) =>
    request(api.post(endpoints.target(id), undefined, { signal }), uploadResponse),
  async upload(target, file, progress, signal) {
    try {
      await storage.put(target.uploadUrl, file, {
        headers: { 'Content-Type': 'video/mp4', ...target.headers },
        signal,
        onUploadProgress: (e) =>
          progress(Math.min(100, Math.round((e.loaded / (e.total || file.size)) * 100))),
      })
    } catch {
      throw new RequestError(
        'The video upload was interrupted or its link expired. Retry to get a fresh link.',
      )
    }
  },
  process: (id, signal) =>
    request(api.post(endpoints.process(id), undefined, { signal }), statusResponse, id),
  status: (id, signal) => request(api.get(endpoints.status(id), { signal }), statusResponse, id),
  recipe: (id, signal) => request(api.get(endpoints.recipe(id), { signal }), recipeResponse, id),
}
