import { expect, test, type Page } from '@playwright/test'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'

test('navigates all tabs, fits the viewport, and persists the chosen theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./#/learn')
  const navigation = page.getByRole('navigation', { name: 'Main navigation' })
  for (const tab of ['Review', 'Practice', 'Dictionary', 'Progress', 'Learn']) {
    const link = navigation.getByRole('link', { name: tab })
    await link.click()
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(tab)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      await page.evaluate(() => window.innerWidth),
    )
  }
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

async function answerText(page: Page, answer: string) {
  await page.getByRole('textbox', { name: /Your answer/ }).fill(answer)
  await page.getByRole('button', { name: 'Check answer' }).click()
}

async function continueExercise(page: Page) {
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
}

test('completes a lesson and keeps XP, attempts, and vocabulary after reload', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./#/learn')
  await page.getByRole('button', { name: /Alphabet basics/ }).click()
  await page.getByText('Vocabulary and examples', { exact: true }).click()
  await expect(page.getByText('Notice ç at the beginning and ë at the end.')).toBeVisible()
  await page.getByText('Vocabulary and examples', { exact: true }).click()
  await page.getByRole('button', { name: '26', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('That choice doesn’t fit')
  await page.getByRole('button', { name: 'Retry' }).click()
  await page.getByRole('button', { name: '36', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Correct!')
  await continueExercise(page)
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1')
  await page.getByRole('button', { name: 'Ç', exact: true }).click()
  await continueExercise(page)
  await page.getByRole('button', { name: 'Sh', exact: true }).click()
  await continueExercise(page)
  await page.getByText('Hint', { exact: true }).click()
  await expect(page.getByText('The word ends with ë.')).toBeVisible()
  await answerText(page, 'buke')
  await expect(page.getByRole('status')).toContainText('Standard spelling: bukë')
  await page.getByRole('button', { name: 'Retry' }).click()
  await answerText(page, 'bukë')
  await continueExercise(page)
  await answerText(page, 'A BAG!')
  await expect(page.getByRole('status')).toHaveText('Correct!')
  await continueExercise(page)
  await page.getByRole('button', { name: 'Skip exercise' }).click()
  await page.getByRole('button', { name: 'shqip', exact: true }).click()
  await continueExercise(page)
  await answerText(page, 'çantë')
  await continueExercise(page)
  await expect(page.getByRole('definition')).toHaveText(['7', '0', '1'])
  await page.getByRole('button', { name: 'Finish lesson' }).click()
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible()
  await expect(page.getByText('10 XP', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'My vocabulary', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'My vocabulary' })).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(4)
  await page.getByRole('searchbox', { name: 'Search dictionary' }).fill('cante')
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByText('bag', { exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'Review', exact: true }).click()
  await expect(page.getByRole('heading', { name: '4 cards due' })).toBeVisible()
  await page.getByRole('button', { name: 'Start review' }).click()
  await page.getByRole('button', { name: 'Favorite bukë' }).click()
  await expect(page.getByRole('button', { name: 'Favorite bukë' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'bukë · Show answer' }).click()
  await expect(page.getByRole('status')).toHaveText('bread')
  await expect(page.getByText('Dua pak bukë.', { exact: true })).toBeVisible()
  await expect(page.getByText('I want some bread.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Good', exact: true }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1')
  await page.getByRole('button', { name: 'End session' }).click()
  await expect(page.getByRole('heading', { name: 'Review complete' })).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['0', '0', '1', '0'])
  await page.getByRole('button', { name: 'Back to review' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '3 cards due' })).toBeVisible()
  await page.getByText('Review history (1)', { exact: true }).click()
  await expect(page.getByText('Good · Due today · Albanian → English')).toBeVisible()
  await page.getByLabel('Review mode').selectOption('favorites')
  await page.getByLabel('Direction').selectOption('en-sq')
  await page.getByLabel('Card format').selectOption('sentence')
  await page.getByLabel('Session length').selectOption('')
  await page.getByRole('button', { name: 'Start review' }).click()
  await page.getByRole('button', { name: 'I want some bread. · Show answer' }).click()
  await expect(page.getByRole('status')).toHaveText('Dua pak bukë.')
  await page.getByRole('button', { name: 'Again', exact: true }).click()
  await expect(page.getByRole('definition')).toHaveText(['1', '0', '0', '0'])
  await page.getByRole('button', { name: 'Back to review' }).click()
  await page.getByLabel('Review mode').selectOption('weak')
  await expect(page.getByRole('button', { name: 'Start review' })).toBeEnabled()
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('definition')).toHaveText(['10 XP', '1 / 6', '9', '1'])
})

test('practices fill-in, branching dialogue, and word order', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('./#/practice')
  await page.getByRole('button', { name: /First conversations/ }).click()
  await answerText(page, 'miremengjes')
  await expect(page.getByRole('status')).toContainText('Accepted. Standard spelling')
  await continueExercise(page)
  await answerText(page, 'quhem')
  await continueExercise(page)
  await page.getByRole('button', { name: 'Skip exercise' }).click()
  await page.getByRole('button', { name: 'Skip exercise' }).click()

  await page.getByRole('button', { name: 'Përshëndetje!', exact: true }).click()
  await page.getByRole('button', { name: 'Continue conversation' }).click()
  await expect(page.getByText('Arta: Si je?', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mirë, faleminderit.', exact: true }).click()
  await page.getByRole('button', { name: 'Continue conversation' }).click()
  await page.getByRole('button', { name: 'Mirupafshim!', exact: true }).click()
  await continueExercise(page)

  const words = page.getByRole('group', { name: 'Available words' })
  for (const word of ['A', 'flisni', 'anglisht?']) {
    await words.getByRole('button', { name: word, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('status')).toHaveText('Correct!')
  await continueExercise(page)
  await page.getByRole('button', { name: 'Skip exercise' }).click()
  await page.getByRole('button', { name: 'Skip exercise' }).click()
  await expect(page.getByRole('heading', { name: 'Practice complete' })).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['4', '0', '4'])
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await expect(page.getByRole('definition')).toHaveText(['0 XP', '0 / 6', '6', '0'])
})

test('validates, downloads, deduplicates, and confirms replacement of backups', async ({ page }) => {
  test.setTimeout(60_000)
  const now = '2026-01-01T00:00:00.000Z'
  const backup = {
    format: 'fjale-user-data', version: 1, exportedAt: now, attempts: [], reviews: [],
    progress: [{ lessonId: 'greetings', completedAt: now, xp: 10 }],
    flashcards: [{ vocabularyId: 'po', dueAt: now, reviewCount: 0, lastReviewedAt: null, favorite: true }],
  }
  await page.goto('./#/progress')
  const upload = page.getByLabel('Choose backup file')
  const file = (data: unknown) => ({ name: 'test-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await upload.setInputFiles(file({ ...backup, version: 99 }))
  await expect(page.getByRole('alert')).toContainText('Nothing was imported')
  await upload.setInputFiles(file(backup))
  await page.getByRole('button', { name: 'Merge backup' }).click()
  await expect(page.getByRole('status')).toContainText('2 new records imported')
  await expect(page.getByText('10 XP', { exact: true })).toBeVisible()
  await upload.setInputFiles(file(backup))
  await page.getByRole('button', { name: 'Merge backup' }).click()
  await expect(page.getByRole('status')).toContainText('0 new records imported')

  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const download = await pendingDownload
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'))
  expect(exported).toMatchObject({ flashcards: backup.flashcards, progress: backup.progress })

  await upload.setInputFiles(file({ ...backup, progress: [], flashcards: [] }))
  const replace = page.getByRole('button', { name: 'Confirm replacement' })
  await expect(replace).toBeDisabled()
  await page.getByRole('checkbox', { name: /Replace all current/ }).check()
  await replace.click()
  await expect(page.getByRole('status')).toHaveText('Local data replaced with the backup.')
  await expect(page.getByText('0 XP', { exact: true })).toBeVisible()
})

test('reloads a direct hash route after the origin goes offline', async ({ page, request }) => {
  // Shut down an isolated origin to simulate loss of connectivity without changing browser policy.
  const server = await preview({ base: '/fjale/', preview: { host: '127.0.0.1', port: 0 } })
  let stopped = false
  async function stop() {
    if (stopped) return
    stopped = true
    await new Promise<void>((resolve, reject) => {
      server.httpServer.close((error) => error ? reject(error) : resolve())
    })
  }
  try {
    const address = server.httpServer.address()
    if (!address || typeof address === 'string') throw new Error('Missing preview address')
    const url = 'http://127.0.0.1:' + address.port + '/fjale/'
    await page.goto(url + '#/dictionary')
    await expect(page.getByRole('heading', { name: 'Dictionary' })).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
    await stop()
    await expect(request.get(url, { timeout: 3000 })).rejects.toThrow()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Dictionary' })).toBeVisible()
    await page.getByRole('link', { name: 'Learn', exact: true }).click()
    await expect(page.getByRole('heading', { name: /Learn Albanian/ })).toBeVisible()
  } finally {
    await stop()
  }
})
