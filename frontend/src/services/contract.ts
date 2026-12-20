import { z } from 'zod'
import { validId } from '../lib/config'

const text = z.string().trim().min(1)
const optional = text.nullish().catch(null)
const seconds = z.number().nonnegative()
const media = text
  .refine((value) => /^https?:\/\//i.test(value) || /^\/(?![\\/])/.test(value))
  .nullish()
  .catch(null)
const confidence = z
  .enum(['SUPPORTED', 'PARTIAL', 'UNCERTAIN', 'NOT_SPECIFIED'])
  .catch('NOT_SPECIFIED')
const ingredient = z.object({
  id: text,
  name: text,
  quantity: z.union([z.number().nonnegative(), text]).nullish().catch(null),
  unit: optional,
  originalPhrase: optional,
  confidence,
  timestamp: seconds.nullish().catch(null),
})
const segment = z.object({ id: text, startTime: seconds, endTime: seconds })
const step = segment
  .extend({
    stepNumber: z.number().int().positive(),
    title: text,
    instructions: text,
    originalSpeech: optional,
    visualCue: optional,
    imageUrl: media,
    frameTimestamp: seconds.nullish().catch(null),
    confidence,
    evidence: z.array(text).catch([]),
  })
  .refine((s) => s.endTime > s.startTime)
const line = segment.extend({ text, language: optional }).refine((s) => s.endTime > s.startTime)
const question = z.object({ id: text, question: text, reason: optional })
const sessionId = z.string().refine(validId)
const recipe = z.object({
  title: text,
  cookName: optional,
  description: optional,
  originalLanguages: z.array(text).catch([]),
  prepTime: optional,
  cookTime: optional,
  servings: z.union([text, z.number().positive()]).nullish().catch(null),
  ingredients: z
    .array(ingredient)
    .nullish()
    .transform((items) => items ?? []),
  steps: z
    .array(step)
    .min(1)
    .transform((items) => items.sort((a, b) => a.startTime - b.startTime)),
  transcript: z
    .array(line)
    .catch([])
    .transform((items) => items.sort((a, b) => a.startTime - b.startTime)),
  unresolvedQuestions: z.array(question).catch([]),
})
export const recipeResponse = z.object({
  sessionId,
  status: z.literal('COMPLETED'),
  videoUrl: media,
  recipe,
})
export const stages = [
  'CREATED',
  'UPLOADING',
  'TRANSCRIBING',
  'ANALYZING',
  'ALIGNING',
  'GENERATING',
  'VALIDATING',
  'COMPLETED',
  'FAILED',
] as const
const activity = z.object({
  id: text,
  tool: optional,
  message: text,
  status: optional,
  timestamp: optional,
})
export const statusResponse = z.object({
  sessionId,
  status: z.enum(stages),
  progress: z.number().min(0).max(100).nullish().catch(null),
  activities: z.array(activity).catch([]),
  error: optional,
  recipeName: optional,
  thumbnailUrl: media,
})
export const uploadResponse = z.object({
  method: z.literal('PUT'),
  uploadUrl: z
    .url()
    .refine(
      (url) => /^https:\/\//i.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(url),
    ),
  headers: z.record(z.string(), z.string()).default({}),
})
export type RecipeResult = z.infer<typeof recipeResponse>
export type Recipe = RecipeResult['recipe']
export type Ingredient = Recipe['ingredients'][number]
export type Step = Recipe['steps'][number]
export type Confidence = Step['confidence']
export type Status = z.infer<typeof statusResponse>
export type Stage = Status['status']
export type UploadTarget = z.infer<typeof uploadResponse>
export interface CreateSession {
  recipeName: string
  cookName: string
  spokenLanguage: 'auto' | 'en' | 'hi'
  outputLanguage: 'en' | 'hi'
  fileName: string
  contentType: 'video/mp4'
  fileSize: number
}
export interface Api {
  create(input: CreateSession, signal: AbortSignal): Promise<Status>
  target(id: string, signal: AbortSignal): Promise<UploadTarget>
  upload(
    target: UploadTarget,
    file: File,
    progress: (percent: number) => void,
    signal: AbortSignal,
  ): Promise<void>
  process(id: string, signal: AbortSignal): Promise<Status>
  status(id: string, signal: AbortSignal): Promise<Status>
  recipe(id: string, signal: AbortSignal): Promise<RecipeResult>
}
export class RequestError extends Error {
  constructor(
    message: string,
    public expired = false,
  ) {
    super(message)
  }
}
export function friendly(error: unknown) {
  return error instanceof RequestError
    ? error.message
    : 'We couldn’t connect. Check your network and try again.'
}
