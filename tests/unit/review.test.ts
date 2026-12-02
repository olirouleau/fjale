import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createUserRepository } from '../../src/data/repository'
import { parseBackup } from '../../src/domain/backup'
import { ratings, reviewQueue, reviewStats, scheduler, type ReviewRequest } from '../../src/domain/review'
import type { Flashcard } from '../../src/domain/schemas'

const initial = '2026-03-01T12:00:00.000Z'
const minutes = (value: number) => new Date(Date.parse(initial) + value * 60_000)
const card: Flashcard = { vocabularyId: 'po', dueAt: initial, introducedAt: initial, lastReviewedAt: null, reviewCount: 0 }
const completion = { lessonId: 'greetings', completedAt: initial }
const request: ReviewRequest = {
  id: 'review-one', sessionId: 'session-one', vocabularyId: 'po', rating: 'good',
  direction: 'sq-en', mode: 'due', format: 'word',
}

describe('adaptive scheduler', () => {
  it('assigns distinct first-review intervals for all four ratings', () => {
    expect(ratings.map((rating) => scheduler.schedule(card, rating, minutes(0)).dueAt))
      .toEqual([10, 720, 1440, 5760].map((interval) => minutes(interval).toISOString()))
  })

  it('grows for successful on-time recall and resets on Again', () => {
    const next = scheduler.schedule(card, 'good', minutes(0))
    const reviewed = { ...card, ...next, lastReviewedAt: initial }
    expect(scheduler.schedule(reviewed, 'good', minutes(1440)).schedule.intervalMinutes).toBe(2880)
    expect(scheduler.schedule(reviewed, 'hard', minutes(1440)).schedule.intervalMinutes).toBe(1728)
    expect(scheduler.schedule(reviewed, 'again', minutes(1440)).dueAt).toBe(minutes(1450).toISOString())
  })

  it('handles early practice and keeps due time monotonic across clock rollback', () => {
    const reviewed = { ...card, ...scheduler.schedule(card, 'good', minutes(0)), lastReviewedAt: initial }
    expect(scheduler.schedule(reviewed, 'easy', minutes(30)).dueAt).toBe(reviewed.dueAt)
    expect(scheduler.schedule(reviewed, 'hard', minutes(30)).dueAt).toBe(reviewed.dueAt)
    expect(scheduler.schedule(reviewed, 'again', minutes(30)).dueAt).toBe(minutes(40).toISOString())
    expect(scheduler.schedule(reviewed, 'again', minutes(-60)).dueAt).toBe(minutes(10).toISOString())
  })

  it('filters and limits queues and allows manual review of future cards', () => {
    const weak = { ...card, vocabularyId: 'jo', ...scheduler.schedule(card, 'again', minutes(0)), favorite: true }
    const older = { ...card, vocabularyId: 'mire', introducedAt: minutes(-8 * 1440).toISOString() }
    const cards = [card, weak, older]
    const now = minutes(0)
    const ids = (mode: Parameters<typeof reviewQueue>[1]['mode'], limit?: number) =>
      reviewQueue(cards, { mode, now, limit, topicIds: new Set(['jo']), random: () => 0 }).map(({ vocabularyId }) => vocabularyId)
    expect(ids('due')).toEqual(['mire', 'po'])
    expect(ids('weak')).toEqual(['jo'])
    expect(ids('recent')).toEqual(['po', 'jo'])
    expect(ids('topic')).toEqual(['jo'])
    expect(ids('favorites')).toEqual(['jo'])
    expect(ids('random', 1)).toEqual(['po'])
    expect(reviewQueue(cards, { mode: 'due', now: minutes(10) })).toHaveLength(3)
  })
})

describe('persistent review data and backups', () => {
  it('shares scheduling across modes and presentations, deduplicates review events and preserves cards on replay', async () => {
    const name = crypto.randomUUID()
    let now = minutes(0)
    const repository = createUserRepository(name, () => now)
    await repository.completeLesson(completion, ['po', 'po', 'jo'])
    const event = await repository.rateCard(request)
    expect(event.nextDueAt).toBe(minutes(1440).toISOString())
    expect(await repository.rateCard(request)).toEqual(event)
    await expect(repository.rateCard({ ...request, rating: 'hard' })).rejects.toThrow('already in use')
    now = minutes(60)
    await repository.setFavorite('po', true)
    const manual = { ...request, id: 'review-two', mode: 'random', direction: 'en-sq', format: 'sentence', rating: 'again' } as const
    expect((await repository.rateCard(manual)).nextDueAt).toBe(minutes(70).toISOString())
    expect(await repository.completeLesson(completion, ['po', 'jo'])).toEqual({ earnedXp: 0, newWords: 0 })
    const reopened = createUserRepository(name, () => now)
    const cards = await reopened.listFlashcards()
    expect(cards).toHaveLength(2)
    expect(cards.find(({ vocabularyId }) => vocabularyId === 'po')).toMatchObject({
      reviewCount: 2, favorite: true, introducedAt: initial, dueAt: minutes(70).toISOString(),
    })
    const events = await reopened.listReviews()
    expect(events[0]).toMatchObject(manual)
    expect(reviewStats(events)).toEqual({ again: 1, hard: 0, good: 1, easy: 0 })
  })

  it('reads older review counts and dates free of fabricated history', async () => {
    const name = crypto.randomUUID()
    const legacy = { vocabularyId: 'po', reviewCount: 4, lastReviewedAt: initial, dueAt: minutes(1440).toISOString() }
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open(name, 3)
      open.onupgradeneeded = () => {
        open.result.createObjectStore('attempts', { keyPath: 'id' })
        open.result.createObjectStore('progress', { keyPath: 'lessonId' })
        open.result.createObjectStore('flashcards', { keyPath: 'vocabularyId' }).add(legacy)
      }
      open.onerror = () => reject(open.error)
      open.onsuccess = () => { open.result.close(); resolve() }
    })
    const source = createUserRepository(name, () => minutes(0))
    expect(await source.listFlashcards()).toEqual([legacy])
    expect(await source.listReviews()).toEqual([])
    const event = await source.rateCard(request)
    expect(event.nextDueAt).toBe(legacy.dueAt)
    expect((await source.listFlashcards())[0]?.reviewCount).toBe(5)
  })

  it('validates backups, keeps local records on merge, and replaces atomically with deduplicated data', async () => {
    const source = createUserRepository(crypto.randomUUID(), () => minutes(0))
    await source.completeLesson(completion, ['po'])
    await source.setFavorite('po', true)
    await source.rateCard(request)
    const backup = await source.exportData()
    const duplicate = { ...backup, flashcards: [...backup.flashcards, { ...backup.flashcards[0], favorite: false }],
      reviews: [...backup.reviews, ...backup.reviews] }
    expect(parseBackup(duplicate)).toEqual(backup)

    const target = createUserRepository(crypto.randomUUID(), () => minutes(0))
    await target.completeLesson({ ...completion, lessonId: 'local-lesson' }, ['po', 'jo'])
    await expect(target.importData({ ...backup, version: 99 }, 'replace')).rejects.toThrow()
    await expect(target.importData({ ...backup, flashcards: [] }, 'replace')).rejects.toThrow()
    expect(await target.importData(duplicate, 'merge')).toBe(2)
    expect(await target.importData(duplicate, 'merge')).toBe(0)
    expect((await target.listFlashcards()).find(({ vocabularyId }) => vocabularyId === 'po')?.favorite).toBeUndefined()
    expect(await target.importData(duplicate, 'replace')).toBe(3)
    expect(await target.exportData()).toEqual(backup)
  })
})
