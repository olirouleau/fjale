import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { curriculum } from '../../src/content/curriculum'
import { createUserRepository } from '../../src/data/repository'
import { attemptSchema, curriculumSchema, exerciseSchema } from '../../src/domain/schemas'

const completedAt = '2026-01-01T00:00:00.000Z'
const completion = { lessonId: 'greetings', completedAt }

describe('runtime validation', () => {
  it('accepts the draft curriculum and rejects dangling references and duplicate IDs', () => {
    expect(curriculum.status).toBe('draft')
    expect(curriculumSchema.safeParse({ ...curriculum, vocabulary: [] }).success).toBe(false)
    expect(curriculumSchema.safeParse({ ...curriculum, units: [...curriculum.units, ...curriculum.units] }).success).toBe(false)
  })
  it('rejects out-of-range answers and invalid persisted records', () => {
    expect(exerciseSchema.safeParse({
      id: 'invalid', kind: 'multiple-choice', prompt: 'Prompt', options: ['A', 'B'], correctIndices: [2], vocabularyIds: ['po'], grammarConcepts: ['yes-no'],
    }).success).toBe(false)
    expect(attemptSchema.safeParse({ id: 'invalid' }).success).toBe(false)
  })
})

describe('IndexedDB repositories', () => {
  it('preserves v1 progress when adding flashcards and XP support', async () => {
    const name = crypto.randomUUID()
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(name, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('attempts', { keyPath: 'id' })
        request.result.createObjectStore('progress', { keyPath: 'lessonId' }).add(completion)
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => { request.result.close(); resolve() }
    })
    const repository = createUserRepository(name)
    expect(await repository.listProgress()).toEqual([completion])
    expect(await repository.listFlashcards()).toEqual([])
  })

  it('keeps first completion and review history across repeated writes and new connections', async () => {
    const name = crypto.randomUUID()
    const repository = createUserRepository(name, () => new Date(completedAt))
    await repository.completeLesson(completion, ['po', 'po'])
    await repository.rateCard({ id: 'event-one', sessionId: 'session-one', vocabularyId: 'po', rating: 'good',
      mode: 'due', direction: 'sq-en', format: 'word' })
    await repository.completeLesson({ ...completion, completedAt: '2026-01-03T00:00:00.000Z' }, ['po'])
    const reopened = createUserRepository(name)
    expect(await reopened.listProgress()).toEqual([{ ...completion, xp: 10 }])
    expect(await reopened.listFlashcards()).toEqual([
      { vocabularyId: 'po', reviewCount: 1, lastReviewedAt: completedAt, dueAt: '2026-01-02T00:00:00.000Z',
        introducedAt: completedAt, schedule: { version: 'fjale-v1', intervalMinutes: 1440, lastRating: 'good' } },
    ])
  })
})
