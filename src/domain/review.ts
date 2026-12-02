import { z } from 'zod'
import type { Flashcard } from './schemas'

const minute = 60_000
const day = 1440
const maxInterval = 365 * day
export const ratings = ['again', 'hard', 'good', 'easy'] as const
export const ratingSchema = z.enum(ratings)
export const directionSchema = z.enum(['sq-en', 'en-sq'])
export const reviewModeSchema = z.enum(['due', 'weak', 'recent', 'topic', 'random', 'favorites'])
export const cardFormatSchema = z.enum(['word', 'sentence'])
const key = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export const scheduleSchema = z.object({
  version: z.literal('fjale-v1'),
  intervalMinutes: z.number().int().min(1).max(maxInterval),
  lastRating: ratingSchema,
})
export const reviewRequestSchema = z.object({
  id: key, sessionId: key, vocabularyId: key, rating: ratingSchema,
  direction: directionSchema, mode: reviewModeSchema, format: cardFormatSchema,
})
export const reviewEventSchema = reviewRequestSchema.extend({
  reviewedAt: z.iso.datetime(), nextDueAt: z.iso.datetime(), schedulerVersion: z.literal('fjale-v1'),
})
export type Rating = z.infer<typeof ratingSchema>
export type Direction = z.infer<typeof directionSchema>
export type ReviewMode = z.infer<typeof reviewModeSchema>
export type CardFormat = z.infer<typeof cardFormatSchema>
export type Schedule = z.infer<typeof scheduleSchema>
export type ReviewRequest = z.infer<typeof reviewRequestSchema>
export type ReviewEvent = z.infer<typeof reviewEventSchema>
export type Clock = () => Date

export interface ReviewScheduler<State extends { version: string }> {
  version: State['version']
  schedule(card: { dueAt: string; lastReviewedAt: string | null; schedule?: State }, rating: Rating, now: Date):
    { dueAt: string; schedule: State }
}

export const scheduler: ReviewScheduler<Schedule> = {
  version: 'fjale-v1',
  schedule(card, rating, now) {
    const existingDue = Date.parse(card.dueAt)
    const lastReview = card.lastReviewedAt ? Date.parse(card.lastReviewedAt) : now.getTime()
    const reviewedAt = Math.max(now.getTime(), lastReview)
    const previous = card.schedule?.intervalMinutes ??
      Math.min(maxInterval, Math.max(0, Math.round((existingDue - lastReview) / minute)))
    const early = !!card.lastReviewedAt && reviewedAt < existingDue
    const intervals = { again: 10, hard: Math.max(day / 2, Math.round(previous * 1.2)),
      good: Math.max(day, previous * 2), easy: Math.max(4 * day, previous * 3) }
    let intervalMinutes = Math.min(maxInterval, intervals[rating])
    let due = reviewedAt + intervalMinutes * minute
    if (early && (rating === 'good' || rating === 'easy')) {
      // Early successful manual practice does not postpone an existing due date.
      due = existingDue
      intervalMinutes = Math.max(1, previous)
    }
    if (early && (rating === 'again' || rating === 'hard') && existingDue < due) {
      due = existingDue
      intervalMinutes = Math.max(1, Math.min(intervalMinutes, previous))
    }
    return {
      dueAt: new Date(due).toISOString(),
      schedule: { version: 'fjale-v1', intervalMinutes, lastRating: rating },
    }
  },
}

export function reviewQueue(cards: readonly Flashcard[], options: {
  mode: ReviewMode; now: Date; limit?: number; topicIds?: ReadonlySet<string>; random?: () => number
}) {
  const { mode, now, limit, topicIds, random = Math.random } = options
  const byDue = [...cards].sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt) || a.vocabularyId.localeCompare(b.vocabularyId))
  const added = (card: Flashcard) => Date.parse(card.introducedAt ?? (card.lastReviewedAt ? '' : card.dueAt))
  switch (mode) {
    case 'due':
      return byDue.filter((card) => Date.parse(card.dueAt) <= now.getTime()).slice(0, limit)
    case 'weak':
      return byDue.filter((card) => card.schedule?.lastRating === 'again' || card.schedule?.lastRating === 'hard').slice(0, limit)
    case 'recent':
      return byDue.filter((card) => added(card) >= now.getTime() - 7 * day * minute && added(card) <= now.getTime())
        .sort((a, b) => added(b) - added(a)).slice(0, limit)
    case 'topic':
      return byDue.filter((card) => topicIds?.has(card.vocabularyId)).slice(0, limit)
    case 'favorites':
      return byDue.filter((card) => card.favorite).slice(0, limit)
    case 'random':
      for (let index = byDue.length - 1; index > 0; index--) {
        const selected = Math.floor(random() * (index + 1))
        const card = byDue[index]!
        byDue[index] = byDue[selected]!
        byDue[selected] = card
      }
      return byDue.slice(0, limit)
  }
}

export function reviewStats(events: readonly ReviewEvent[]) {
  const counts: Record<Rating, number> = { again: 0, hard: 0, good: 0, easy: 0 }
  for (const event of events) counts[event.rating]++
  return counts
}
