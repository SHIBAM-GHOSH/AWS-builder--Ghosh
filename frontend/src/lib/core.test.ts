import { describe, expect, it } from 'vitest'
import { time, atTime, validateFile, validateDuration, validId } from './config'
import { recipeResponse, statusResponse, uploadResponse } from '../services/contract'
import { sample } from '../mocks/sample'
import { mockApi, simulatedStatus } from '../services/mockApi'
describe('video and timestamps', () => {
  it('checks type and size before creating an object URL', () => {
    expect(validateFile(new File(['a'], 'a.mov'))).toMatch(/MP4/)
    expect(validateFile({ name: 'a.mp4', type: 'video/mp4', size: 100000001 } as File)).toMatch(
      /100 MB/,
    )
    expect(validateFile(new File(['a'], 'a.MP4', { type: 'video/mp4' }))).toBeUndefined()
  })
  it('enforces finite duration and an inclusive upper bound', () => {
    expect(validateDuration(600)).toBeUndefined()
    for (const d of [0, NaN, Infinity, 600.1]) expect(validateDuration(d)).toBeTruthy()
  })
  it('uses seconds and half-open step intervals', () => {
    expect(time(72.88)).toBe('01:12')
    expect(atTime(sample.steps, 23.999)).toBe(1)
    expect(atTime(sample.steps, 24)).toBe(2)
    expect(atTime(sample.transcript, 31)).toBe(3)
    expect(atTime(sample.steps, 72)).toBe(-1)
  })
})
describe('contracts', () => {
  it('rejects invalid routes and unknown statuses', () => {
    expect(validId('../test')).toBe(false)
    expect(validId('abc-123_2')).toBe(true)
    expect(statusResponse.safeParse({ sessionId: 'abc', status: 'UNRECOGNIZED' }).success).toBe(
      false,
    )
  })
  it('validates the sample and preserves unknown quantities', async () => {
    const data = recipeResponse.parse(await mockApi.recipe('demo', new AbortController().signal))
    expect(data.recipe.ingredients[1].quantity).toBeNull()
    expect(data.recipe.steps).toHaveLength(6)
  })
  it('handles missing optional data and malformed timestamps', () => {
    const input = {
      sessionId: 'sample',
      status: 'COMPLETED',
      recipe: { title: 'A dish', steps: [sample.steps[0]] },
    }
    expect(recipeResponse.parse(input).recipe.ingredients).toEqual([])
    expect(recipeResponse.parse(input).recipe.transcript).toEqual([])
    expect(
      recipeResponse.safeParse({
        ...input,
        recipe: { ...input.recipe, steps: [{ ...sample.steps[0], endTime: -1 }] },
      }).success,
    ).toBe(false)
  })
  it('accepts only PUT and preserves signed headers', () => {
    const data = {
      method: 'PUT',
      uploadUrl: 'https://media.example/put',
      headers: { 'x-amz-meta-id': 'xyz' },
    }
    expect(uploadResponse.parse(data)).toEqual(data)
    expect(uploadResponse.safeParse({ ...data, method: 'POST' }).success).toBe(false)
    expect(uploadResponse.safeParse({ ...data, uploadUrl: 'javascript:alert(1)' }).success).toBe(
      false,
    )
  })
  it('derives progress from the demo URL across refreshes', () => {
    const now = Date.now(),
      id = 'sample-' + now.toString(36)
    expect(simulatedStatus(id, now).status).toBe('TRANSCRIBING')
    expect(simulatedStatus(id, now + 6000).status).toBe('ALIGNING')
    expect(simulatedStatus(id, now + 15000).status).toBe('COMPLETED')
    expect(() => simulatedStatus('not-sample')).toThrow()
  })
})
