import { test, expect } from '@playwright/test'
import { sample } from '../src/mocks/sample'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync, statSync } from 'node:fs'
test.use({ baseURL: 'http://127.0.0.1:4174' })
test('live contract with intercepted API, raw PUT, signed headers, failure and retry', async ({
  page,
}) => {
  const clip = 'public/videos/walkthrough.mp4'
  let started = 0,
    received = 0
  const sessionId = 'live123'
  const chunks: Buffer[] = []
  let signed, auth
  const receiver = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:4174')
    res.setHeader('Access-Control-Allow-Methods', 'PUT')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-amz-meta-id')
    if (req.method !== 'PUT') {
      res.end()
      return
    }
    signed = req.headers['x-amz-meta-id']
    auth = req.headers.authorization
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => {
      received = Buffer.concat(chunks).length
      res.end()
    })
  })
  receiver.listen(0, '127.0.0.1')
  await once(receiver, 'listening')
  receiver.unref()
  const address = receiver.address()
  if (!address || typeof address === 'string') throw Error('No local test port')
  const uploadUrl = 'http://127.0.0.1:' + address.port + '/media-upload'
  await page.route('**/api/sessions**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    if (path.endsWith('/sessions')) {
      expect(req.postDataJSON().fileSize).toBe(statSync(clip).size)
      return route.fulfill({ json: { sessionId, status: 'CREATED' } })
    }
    if (path.endsWith('upload-url'))
      return route.fulfill({
        json: {
          method: 'PUT',
          headers: { 'Content-Type': 'video/mp4', 'x-amz-meta-id': 'abc' },
          uploadUrl,
        },
      })
    if (path.endsWith('/process')) {
      started++
      return route.fulfill({ json: { sessionId, status: 'TRANSCRIBING' } })
    }
    if (path.endsWith('/recipe'))
      return route.fulfill({
        json: {
          sessionId,
          status: 'COMPLETED',
          recipe: { ...sample, ingredients: [], steps: [{ ...sample.steps[0], imageUrl: null }] },
        },
      })
    return route.fulfill({
      json: {
        sessionId,
        status: started === 1 ? 'FAILED' : 'COMPLETED',
        error: 'Transcription failed. Internal private stack trace',
      },
    })
  })
  await page.goto('/upload')
  await page.locator('input[type=file]').setInputFiles(clip)
  await page.getByRole('checkbox').check()
  await page.getByText('Generate my recipe').click()
  await expect(page.getByText(/couldn’t transcribe/)).toBeVisible()
  receiver.close()
  expect(received).toBe(statSync(clip).size)
  expect(Buffer.concat(chunks).equals(readFileSync(clip))).toBe(true)
  expect(auth).toBeUndefined()
  expect(signed).toBe('abc')
  await expect(page.locator('main')).not.toContainText('private stack')
  await page.getByText('Retry processing').click()
  await expect(page.getByText('Recording unavailable')).toBeVisible()
  await expect(page.getByText(/No ingredients/)).toBeVisible()
  expect(started).toBe(2)
})
test('expired, unknown, offline and malformed responses', async ({ page }) => {
  await page.route('**/api/**', (r) => r.fulfill({ status: 410 }))
  await page.goto('/processing/lost')
  await expect(page.getByText('Session unavailable')).toBeVisible()
  await page.route('**/api/**', (r) =>
    r.fulfill({ json: { sessionId: 'lost', status: 'UNKNOWN' } }),
  )
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('unknown response')
  await page.route('**/api/**', (r) => r.abort())
  await page.goto('/recipe/lost')
  await expect(page.getByRole('alert')).toContainText('could not be reached')
  await page.goto('/recipe/bad!')
  await expect(page.getByText('Invalid recipe link')).toBeVisible()
})
