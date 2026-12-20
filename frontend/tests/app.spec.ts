import { test, expect, type Page } from '@playwright/test'
const clip = 'public/videos/walkthrough.mp4'
const ready = async (page: Page) => {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() =>
    Array.from(document.images).every((i) => i.naturalWidth > 0 || i.loading === 'lazy'),
  )
}
test('home navigation, sample timestamps and deep links', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('memories')
  await page.getByText('How it works', { exact: true }).first().click()
  await expect(page.locator('#how-it-works')).toBeInViewport()
  await page.getByRole('link', { name: /Open step 03/ }).click()
  await expect(page.locator('.step.active')).toContainText('Roast the carrots')
  await page.reload()
  await expect(page.locator('.step.active')).toContainText('Roast the carrots')
  await page.getByLabel('Andaaz Se home').first().click()
  await page.getByText('Upload cooking video').click()
  await expect(page).toHaveURL(/upload$/)
  await page.getByText('Try a sample video').click()
  await expect(page.locator('ol .now')).toBeVisible()
  await page.goto('/no-page')
  await expect(page.getByRole('heading')).toContainText('cookbook')
  expect(errors).toEqual([])
})
test('chapters, real playback, transcript, modes, edits, print and library', async ({ page }) => {
  await page.goto('/recipe/demo')
  const video = page.locator('video')
  await expect(video).toHaveJSProperty('duration', 72)
  await page.getByRole('checkbox', { name: 'Red carrots' }).check()
  await expect(page.getByText('Needs clarification').first()).toBeVisible()
  await page.getByRole('button', { name: 'Edit quantity for Ghee' }).click()
  await page.getByLabel('Your quantity and unit').fill('2 tbsp')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByText(/Your edit/)).toContainText('2 tbsp')
  await page.getByRole('button', { name: 'Chapter 3', exact: false }).click()
  await expect(video).toHaveJSProperty('paused', false)
  await expect(page.locator('.speaking')).toContainText('ghee')
  await video.evaluate((v: HTMLVideoElement) => v.pause())
  const position = await video.evaluate((v: HTMLVideoElement) => v.currentTime)
  expect(position).toBeGreaterThanOrEqual(24)
  await page.getByText('Dadi Mode').click()
  expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBe(position)
  await expect(page.getByRole('checkbox', { name: 'Red carrots' })).toBeChecked()
  await page.getByLabel('Playback speed').selectOption('2')
  await video.evaluate((v: HTMLVideoElement) => {
    v.currentTime = 35.7
    return v.play()
  })
  await expect(page.locator('.step.active')).toContainText('Pour in the milk')
  await expect(page.locator('.speaking')).toContainText('दूध')
  await page.locator('#step-5 .frame').click()
  await expect(page.locator('.step.active')).toContainText('Reduce and sweeten')
  await page.locator('#step-5 input').check()
  await page.getByRole('button', { name: 'Cooking mode' }).click()
  await expect(page.locator('.step:visible')).toHaveCount(1)
  await page.getByRole('button', { name: 'Previous' }).click()
  await expect(page.locator('.step:visible')).toContainText('Pour in the milk')
  await page.getByRole('button', { name: 'Exit cooking mode' }).click()
  await expect(page.locator('#step-5 input')).toBeChecked()
  await page.locator('.ingredients summary').click()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.player')).toBeHidden()
  await expect(page.locator('.ingredient').first()).toBeVisible()
  await expect(page.locator('.step:visible')).toHaveCount(6)
  await page.pdf({ path: 'test-results/recipe.pdf', format: 'A4' })
  await page.emulateMedia({ media: 'screen' })
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByText('My recipes').click()
  await page.reload()
  await expect(page.locator('.saved')).toBeVisible()
  await page.getByLabel('Search recipes').fill('xyz')
  await expect(page.getByText('No matching recipes')).toBeVisible()
  await page.getByText('Clear search').click()
  await page.getByRole('button', { name: /Remove Dadi/ }).click()
  await expect(page.getByText('Your cookbook is waiting')).toBeVisible()
})
test('rejects invalid files, previews locally, cancels, retries, refreshes and completes', async ({
  page,
}) => {
  await page.goto('/upload')
  const picker = page.locator('[type=file]')
  await picker.setInputFiles({
    name: 'test.mov',
    mimeType: 'video/quicktime',
    buffer: Buffer.from('file'),
  })
  await expect(page.getByRole('alert')).toContainText('MP4')
  await picker.setInputFiles({
    name: 'bad.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('invalid'),
  })
  await expect(page.getByRole('alert')).toContainText('play')
  await picker.setInputFiles(clip)
  await expect(page.getByText(/01:12/)).toBeVisible()
  await page.getByText('Remove').click()
  await expect(page.locator('video')).toHaveCount(0)
  await picker.setInputFiles(clip)
  await page.getByLabel('Recipe name').fill('Winter dessert')
  await page.getByRole('checkbox').check()
  await page.getByText('Generate my recipe').click()
  await expect(page.getByText('20%')).toBeVisible()
  await page.getByText('Cancel upload').click()
  await page.getByText('Retry upload').click()
  await expect(page.locator('ol').getByText('Listening to the original instructions')).toHaveClass(
    'now',
  )
  await expect(page.locator('video')).toBeVisible()
  await expect(page.getByText('Winter dessert')).toBeVisible()
  await page.reload()
  await page.getByText('Agent activity').click()
  await expect(page.getByText(/Retrieved Hindi/)).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.now')).toContainText('Matching words', { timeout: 8000 })
  await expect(page).toHaveURL(/recipe\/sample-/, { timeout: 18000 })
  await expect(page.locator('article')).toHaveCount(6)
})
test('all breakpoints and mobile menu', async ({ page }) => {
  test.setTimeout(120000)
  for (const width of [375, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    for (const route of [
      '/',
      '/upload',
      '/recipe/demo',
      '/recipes',
      '/processing/sample-' + Date.now().toString(36),
    ]) {
      await page.goto(route)
      await page.locator('h1').first().waitFor()
      await ready(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), width + route).toBe(
        width,
      )
      if (width === 375 && route === '/') {
        await page.getByLabel('Open menu').click()
        await page.getByRole('link', { name: 'Sample recipe', exact: true }).click()
        await expect(page.locator('video')).toBeVisible()
      }
    }
  }
})
