import { z } from 'zod'
import { reviewEventSchema } from './review'
import { attemptSchema, flashcardSchema, userProgressSchema } from './schemas'

export const backupSchema = z.object({
  format: z.literal('fjale-user-data'), version: z.literal(1), exportedAt: z.iso.datetime(),
  attempts: z.array(attemptSchema),
  progress: z.array(userProgressSchema),
  flashcards: z.array(flashcardSchema),
  reviews: z.array(reviewEventSchema),
}).refine((backup) => {
  const words = new Set(backup.flashcards.map((card) => card.vocabularyId))
  return backup.reviews.every((event) => words.has(event.vocabularyId))
}, 'Every review must reference a vocabulary record in the backup')

export type UserBackup = z.infer<typeof backupSchema>
export type ImportMode = 'merge' | 'replace'

function firstByKey<T>(rows: T[], key: (row: T) => string) {
  const seen = new Set<string>()
  return rows.filter((row) => {
    const id = key(row)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

export function parseBackup(input: unknown) {
  const backup = backupSchema.parse(input)
  return {
    ...backup,
    attempts: firstByKey(backup.attempts, (row) => row.id),
    progress: firstByKey(backup.progress, (row) => row.lessonId),
    flashcards: firstByKey(backup.flashcards, (row) => row.vocabularyId),
    reviews: firstByKey(backup.reviews, (row) => row.id),
  }
}
