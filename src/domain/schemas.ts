import { z } from 'zod'
import { scheduleSchema } from './review'

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const label = z.string().trim().min(1)
const timestamp = z.iso.datetime()
const index = z.number().int().nonnegative()
const unique = (values: readonly string[]) => new Set(values).size === values.length

export const levelSchema = z.enum(['A1', 'A2', 'B1'])
export const vocabularySchema = z.object({
  id, albanian: label, english: label, example: label.optional(),
  sentence: z.object({ albanian: label, english: label }).optional(),
})
export const answerPolicySchema = z.object({
  capitalization: z.enum(['ignore', 'strict']).optional(),
  punctuation: z.enum(['ignore', 'strict']).optional(),
  diacritics: z.enum(['strict', 'accept-with-feedback']).optional(),
})

const base = z.object({
  id, prompt: label, vocabularyIds: z.array(id).min(1), grammarConcepts: z.array(id),
  hint: label.optional(), explanation: label.optional(),
})
const typedExercise = base.extend({
  kind: z.enum(['english-to-albanian', 'albanian-to-english', 'fill-in-the-blank']),
  answerLanguage: z.enum(['sq', 'en']),
  acceptedAnswers: z.array(label).min(1),
  normalization: answerPolicySchema.optional(),
})
const conversationChoice = z.object({
  id, text: label, correct: z.boolean(), feedback: label.optional(), next: id.nullable(),
})
const conversationNode = z.object({
  id, line: label, choices: z.array(conversationChoice).min(2),
})
const rawExercise = z.discriminatedUnion('kind', [
  base.extend({
    kind: z.literal('multiple-choice'), options: z.array(label).min(2),
    correctIndices: z.array(index).min(1),
  }),
  typedExercise,
  base.extend({
    kind: z.literal('word-arrangement'), tiles: z.array(label).min(2),
    acceptedOrders: z.array(z.array(label).min(2)).min(1),
  }),
  base.extend({ kind: z.literal('conversation'), start: id, nodes: z.array(conversationNode).min(1) }),
])
export type Exercise = z.infer<typeof rawExercise>
export type ConversationExercise = Extract<Exercise, { kind: 'conversation' }>
export type AnswerSubmission = number | string | string[]

function validConversation(exercise: ConversationExercise) {
  const nodes = new Map(exercise.nodes.map((node) => [node.id, node]))
  if (nodes.size !== exercise.nodes.length) return false
  const completed = new Set<string>()
  const visiting = new Set<string>()
  function visit(id: string): boolean {
    if (completed.has(id)) return true
    const node = nodes.get(id)
    if (!node || visiting.has(id) || !unique(node.choices.map((choice) => choice.id)) ||
      !unique(node.choices.map((choice) => choice.text)) || !node.choices.some((choice) => choice.correct)) return false
    visiting.add(id)
    if (!node.choices.every(({ next }) => next === null || visit(next))) return false
    visiting.delete(id)
    completed.add(id)
    return true
  }
  return visit(exercise.start) && completed.size === nodes.size
}

export const exerciseSchema = rawExercise.refine((exercise) => {
  if (!unique(exercise.vocabularyIds) || !unique(exercise.grammarConcepts)) return false
  switch (exercise.kind) {
    case 'multiple-choice':
      return unique(exercise.options) && new Set(exercise.correctIndices).size === exercise.correctIndices.length &&
        exercise.correctIndices.every((answer) => answer < exercise.options.length)
    case 'word-arrangement': {
      const tiles = JSON.stringify([...exercise.tiles].sort())
      return exercise.acceptedOrders.every((order) => JSON.stringify([...order].sort()) === tiles)
    }
    case 'conversation':
      return validConversation(exercise)
    default:
      return unique(exercise.acceptedAnswers) &&
        (exercise.kind !== 'fill-in-the-blank' || exercise.prompt.includes('___')) &&
        (exercise.kind !== 'english-to-albanian' || exercise.answerLanguage === 'sq') &&
        (exercise.kind !== 'albanian-to-english' || exercise.answerLanguage === 'en')
  }
}, 'Exercise answers, metadata, or conversation paths are invalid')

export const lessonSchema = z.object({
  id, title: label, objectives: z.array(label).min(1), vocabularyIds: z.array(id).min(1),
  examples: z.array(z.object({ albanian: label, english: label, context: label.optional() })).min(1),
  exercises: z.array(exerciseSchema).min(1),
})
export const unitSchema = z.object({
  id, level: levelSchema, title: label, lessons: z.array(lessonSchema).min(1),
})
export const curriculumSchema = z.object({
  version: z.number().int().positive(), status: z.enum(['draft', 'reviewed']),
  vocabulary: z.array(vocabularySchema), units: z.array(unitSchema),
}).refine((curriculum) => {
  const vocabulary = new Set(curriculum.vocabulary.map((word) => word.id))
  const lessons = curriculum.units.flatMap((unit) => unit.lessons)
  const exercises = lessons.flatMap((lesson) => lesson.exercises)
  return vocabulary.size === curriculum.vocabulary.length && unique(curriculum.units.map(({ id }) => id)) &&
    unique(lessons.map(({ id }) => id)) && unique(exercises.map(({ id }) => id)) && lessons.every((lesson) =>
      unique(lesson.vocabularyIds) && lesson.vocabularyIds.every((word) => vocabulary.has(word)) &&
      lesson.exercises.every((exercise) => exercise.vocabularyIds.every((word) => lesson.vocabularyIds.includes(word))))
}, 'IDs must be unique and exercise vocabulary must be introduced in the lesson')

const attemptBase = z.object({
  id, lessonId: id, exerciseId: id, correct: z.boolean(), createdAt: timestamp,
})
export const gradedAttemptSchema = attemptBase.extend({
  sessionId: id, kind: z.enum(['multiple-choice', 'english-to-albanian', 'albanian-to-english',
    'fill-in-the-blank', 'word-arrangement', 'conversation']),
  vocabularyIds: z.array(id).min(1), grammarConcepts: z.array(id), conversationNodeId: id.optional(),
  answer: z.union([index, label, z.array(label).min(1)]),
})
const legacyAttemptSchema = attemptBase.extend({ selectedIndex: index, sessionId: z.never().optional() })
export const attemptSchema = z.union([gradedAttemptSchema, legacyAttemptSchema])

export const flashcardSchema = z.object({
  vocabularyId: id, reviewCount: index, lastReviewedAt: timestamp.nullable(), dueAt: timestamp,
  introducedAt: timestamp.optional(), favorite: z.boolean().optional(), schedule: scheduleSchema.optional(),
})
export const userProgressSchema = z.object({ lessonId: id, completedAt: timestamp, xp: index.optional() })
export type Attempt = z.infer<typeof attemptSchema>
export type GradedAttempt = z.infer<typeof gradedAttemptSchema>
export type Flashcard = z.infer<typeof flashcardSchema>
export type UserProgress = z.infer<typeof userProgressSchema>
export type Vocabulary = z.infer<typeof vocabularySchema>
export type Lesson = z.infer<typeof lessonSchema>
export type Curriculum = z.infer<typeof curriculumSchema>
