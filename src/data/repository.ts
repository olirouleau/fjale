import { openDB, type DBSchema } from 'idb'
import { parseBackup, type ImportMode, type UserBackup } from '../domain/backup'
import { reviewEventSchema, reviewRequestSchema, scheduler, type Clock, type ReviewEvent, type ReviewRequest } from '../domain/review'
import {
  attemptSchema, flashcardSchema, userProgressSchema,
  type Attempt, type Flashcard, type UserProgress,
} from '../domain/schemas'

export type CompletionResult = { earnedXp: number; newWords: number }

export interface UserRepository {
  listAttempts(): Promise<Attempt[]>
  recordAttempt(attempt: Attempt): Promise<void>
  listProgress(): Promise<UserProgress[]>
  completeLesson(progress: UserProgress, vocabularyIds: readonly string[]): Promise<CompletionResult>
  listFlashcards(): Promise<Flashcard[]>
  rateCard(request: ReviewRequest): Promise<ReviewEvent>
  setFavorite(vocabularyId: string, favorite: boolean): Promise<void>
  listReviews(): Promise<ReviewEvent[]>
  exportData(): Promise<UserBackup>
  importData(data: unknown, mode: ImportMode): Promise<number>
}

interface UserDatabase extends DBSchema {
  attempts: { key: string; value: Attempt }
  progress: { key: string; value: UserProgress }
  flashcards: { key: string; value: Flashcard }
  reviews: { key: string; value: ReviewEvent }
}

export function createUserRepository(name = 'fjale-user', clock: Clock = () => new Date()): UserRepository {
  let connection: ReturnType<typeof openDB<UserDatabase>> | undefined
  function database() {
    connection ??= openDB<UserDatabase>(name, 4, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore('attempts', { keyPath: 'id' })
          db.createObjectStore('progress', { keyPath: 'lessonId' })
        }
        if (oldVersion < 2) db.createObjectStore('flashcards', { keyPath: 'vocabularyId' })
        // V3 adds XP. V4 adds an event log and reads legacy card schedules on demand.
        if (oldVersion < 4) db.createObjectStore('reviews', { keyPath: 'id' })
      },
      blocking(_current, _next, event) {
        (event.target as IDBDatabase).close()
        connection = undefined
      },
      terminated() {
        connection = undefined
      },
    }).catch((error: unknown) => {
      connection = undefined
      throw error
    })
    return connection
  }

  return {
    async listAttempts() {
      return attemptSchema.array().parse(await (await database()).getAll('attempts'))
    },
    async recordAttempt(attempt) {
      await (await database()).put('attempts', attemptSchema.parse(attempt))
    },
    async listProgress() {
      return userProgressSchema.array().parse(await (await database()).getAll('progress'))
    },
    async completeLesson(progress, vocabularyIds) {
      const completion = userProgressSchema.parse(progress)
      const cards = [...new Set(vocabularyIds)].map((vocabularyId) => flashcardSchema.parse({
        vocabularyId, reviewCount: 0, lastReviewedAt: null, dueAt: completion.completedAt, introducedAt: completion.completedAt,
      }))
      const tx = (await database()).transaction(['progress', 'flashcards'], 'readwrite')
      const progressStore = tx.objectStore('progress')
      const cardStore = tx.objectStore('flashcards')
      // The lesson key is the first-completion event key across tabs and retries.
      const alreadyCompleted = await progressStore.get(completion.lessonId)
      const earnedXp = alreadyCompleted ? 0 : 10
      if (!alreadyCompleted) await progressStore.add({ ...completion, xp: earnedXp })
      let newWords = 0
      for (const card of cards) {
        if (!(await cardStore.get(card.vocabularyId))) {
          await cardStore.add(card)
          newWords += 1
        }
      }
      await tx.done
      return { earnedXp, newWords }
    },
    async listFlashcards() {
      return flashcardSchema.array().parse(await (await database()).getAll('flashcards'))
    },
    async rateCard(input) {
      const rating = reviewRequestSchema.parse(input)
      const tx = (await database()).transaction(['flashcards', 'reviews'], 'readwrite')
      const cards = tx.objectStore('flashcards')
      const reviews = tx.objectStore('reviews')
      const saved = await reviews.get(rating.id)
      if (saved) {
        await tx.done
        if (Object.entries(rating).some(([key, field]) => saved[key as keyof ReviewRequest] !== field)) {
          throw new Error('This review ID is already in use')
        }
        return reviewEventSchema.parse(saved)
      }
      const card = flashcardSchema.parse(await cards.get(rating.vocabularyId))
      const now = clock()
      const reviewedAt = new Date(Math.max(now.getTime(), Date.parse(card.lastReviewedAt ?? now.toISOString())))
      const next = scheduler.schedule(card, rating.rating, reviewedAt)
      const event = reviewEventSchema.parse({
        ...rating, reviewedAt: reviewedAt.toISOString(), nextDueAt: next.dueAt, schedulerVersion: scheduler.version,
      })
      const updated = flashcardSchema.parse({
        ...card, ...next, reviewCount: card.reviewCount + 1, lastReviewedAt: event.reviewedAt,
      })
      await Promise.all([cards.put(updated), reviews.add(event), tx.done])
      return event
    },
    async setFavorite(vocabularyId, favorite) {
      const tx = (await database()).transaction('flashcards', 'readwrite')
      const card = flashcardSchema.parse(await tx.store.get(vocabularyId))
      await Promise.all([tx.store.put(flashcardSchema.parse({ ...card, favorite })), tx.done])
    },
    async listReviews() {
      const reviews = reviewEventSchema.array().parse(await (await database()).getAll('reviews'))
      return reviews.sort((a, b) => Date.parse(b.reviewedAt) - Date.parse(a.reviewedAt))
    },
    async exportData() {
      const tx = (await database()).transaction(['attempts', 'progress', 'flashcards', 'reviews'])
      const [attempts, progress, flashcards, reviews] = await Promise.all([
        tx.objectStore('attempts').getAll(), tx.objectStore('progress').getAll(),
        tx.objectStore('flashcards').getAll(), tx.objectStore('reviews').getAll(), tx.done,
      ])
      return parseBackup({
        format: 'fjale-user-data', version: 1, exportedAt: clock().toISOString(), attempts, progress, flashcards, reviews,
      })
    },
    async importData(input, mode) {
      const data = parseBackup(input)
      const tx = (await database()).transaction(['attempts', 'progress', 'flashcards', 'reviews'], 'readwrite')
      const storeData = [
        ['attempts', data.attempts.map((row) => [row.id, row] as const)],
        ['progress', data.progress.map((row) => [row.lessonId, row] as const)],
        ['flashcards', data.flashcards.map((row) => [row.vocabularyId, row] as const)],
        ['reviews', data.reviews.map((row) => [row.id, row] as const)],
      ] as const
      const writes = storeData.map(async ([name, rows]) => {
        const store = tx.objectStore(name)
        if (mode === 'replace') await store.clear()
        let count = 0
        for (const [id, row] of rows) {
          if (mode === 'replace' || (await store.getKey(id)) === undefined) {
            await store.add(row)
            count++
          }
        }
        return count
      })
      const [counts] = await Promise.all([Promise.all(writes), tx.done])
      return counts.reduce((sum, count) => sum + count, 0)
    },
  }
}

export const userRepository = createUserRepository()
