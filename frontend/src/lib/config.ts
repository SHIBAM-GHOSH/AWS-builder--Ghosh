const positive = (value: string | undefined, fallback: number) =>
  Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback
const env = import.meta.env
export const config = {
  mock: env.VITE_USE_MOCK !== 'false',
  base: env.VITE_API_BASE_URL || 'http://localhost:8000',
  maxMB: positive(env.VITE_MAX_UPLOAD_MB, 100),
  maxSeconds: positive(env.VITE_MAX_VIDEO_SECONDS, 600),
  github: /^https:\/\/github\.com\//i.test(env.VITE_GITHUB_URL || '') ? env.VITE_GITHUB_URL : '',
  credits: env.VITE_TEAM_CREDITS,
  hindi: env.VITE_HINDI_OUTPUT === 'true',
}
export const validId = (id: string) => /^[a-zA-Z0-9_-]{1,128}$/.test(id)
export const time = (value: number) =>
  [Math.floor(value / 60), Math.floor(value % 60)].map((n) => String(n).padStart(2, '0')).join(':')
export function atTime(items: { startTime: number; endTime: number }[], seconds: number) {
  return items.findIndex((item) => item.startTime <= seconds && seconds < item.endTime)
}
export function validateFile(file: File) {
  if (!/\.mp4$/i.test(file.name) || (file.type && file.type !== 'video/mp4'))
    return 'Choose an MP4 video. Other formats are not supported.'
  if (file.size > config.maxMB * 1000000) return 'Choose a video up to ' + config.maxMB + ' MB.'
  if (!file.size) return 'This file is empty. Choose another recording.'
}
export function validateDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0)
    return 'The duration is unavailable. Try another MP4.'
  if (seconds > config.maxSeconds)
    return 'Trim the recording to ' + config.maxSeconds + ' seconds or less.'
}
