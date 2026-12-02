import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { curriculum } from '../../src/content/curriculum'
import { createUserRepository } from '../../src/data/repository'
import { gradeExercise, gradeText, summarize } from '../../src/domain/lessonEngine'
import { exerciseSchema } from '../../src/domain/schemas'

const lessons = curriculum.units.flatMap((unit) => unit.lessons)
const exercises = lessons.flatMap((lesson) => lesson.exercises)
const completedAt = '2026-01-01T00:00:00.000Z'

describe('lesson scoring', () => {
  it('starts with a six-lesson draft covering all exercise kinds', () => {
    expect(lessons).toHaveLength(6)
    for (const lesson of lessons) {
      expect(lesson.exercises.length).toBeGreaterThanOrEqual(8)
      expect(lesson.exercises.length).toBeLessThanOrEqual(15)
    }
    expect(new Set(exercises.map(({ kind }) => kind)).size).toBe(6)
  })

  it('accepts authored answers and honors capitalization and punctuation policies', () => {
    expect(gradeText('  bye! ', ['Goodbye', 'Bye']).correct).toBe(true)
    expect(gradeText("I’m fine.", ["I'm fine"]).correct).toBe(true)
    expect(gradeText('hello!', ['Hello!'], { capitalization: 'strict' }).correct).toBe(false)
    expect(gradeText('Hello', ['Hello!'], { punctuation: 'strict' }).correct).toBe(false)
  })

  it('distinguishes Unicode-equivalent spelling, omitted marks, and unrelated typos', () => {
    expect(gradeText('c\u0327ante\u0308', ['çantë'])).toEqual({ correct: true, feedback: 'Correct!' })
    expect(gradeText('cante', ['çantë']).feedback).toContain('Standard spelling: çantë')
    expect(gradeText('cante', ['çantë']).correct).toBe(false)
    expect(gradeText('cante', ['çantë'], { diacritics: 'accept-with-feedback' })).toEqual({
      correct: true, feedback: 'Accepted. Standard spelling uses ë or ç here: çantë',
    })
    expect(gradeText('canta', ['çantë'], { diacritics: 'accept-with-feedback' }).correct).toBe(false)
    expect(gradeText('!!!', ['?']).correct).toBe(false)
  })

  it('scores arrangement order and counts only final outcomes in the summary', () => {
    const exercise = exercises.find(({ kind }) => kind === 'word-arrangement')!
    expect(gradeExercise(exercise, ['Mirë,', 'faleminderit.', 'Po', 'ti?']).correct).toBe(true)
    expect(gradeExercise(exercise, ['Po', 'ti?', 'Mirë,', 'faleminderit.']).correct).toBe(false)
    expect(summarize(['correct', 'incorrect', 'skipped', 'correct'])).toEqual({ correct: 2, incorrect: 1, skipped: 1 })
  })

  it('routes valid choices down separate paths and rejects cyclic content', () => {
    const exercise = exercises.find((item) => item.kind === 'conversation')!
    expect(gradeExercise(exercise, 'say-good-morning')).toMatchObject({ correct: true, next: 'name' })
    expect(gradeExercise(exercise, 'say-hello')).toMatchObject({ correct: true, next: 'wellbeing' })
    expect(gradeExercise(exercise, 'say-goodbye')).toMatchObject({ correct: false })
    expect(gradeExercise(exercise, 'return-goodbye', 'closing')).toMatchObject({ correct: true, next: null })
    const nodes = exercise.nodes.map((node) => node.id === 'closing'
      ? { ...node, choices: node.choices.map((choice) => ({ ...choice, next: exercise.start })) } : node)
    expect(exerciseSchema.safeParse({ ...exercise, nodes }).success).toBe(false)
  })
})

describe('lesson persistence', () => {
  it('stores incorrect and correct attempts with stable exercise metadata', async () => {
    const name = crypto.randomUUID()
    const repository = createUserRepository(name)
    const attempt = {
      id: 'first-attempt', sessionId: 'session-one', lessonId: 'first-conversations',
      exerciseId: 'conversation-meet-arta', kind: 'conversation' as const, conversationNodeId: 'opening',
      vocabularyIds: ['pershendetje', 'miremengjes'], grammarConcepts: ['greetings'],
      answer: 'say-goodbye', createdAt: completedAt, correct: false,
    }
    const retry = { ...attempt, id: 'retry-attempt', answer: 'say-hello', correct: true }
    await repository.recordAttempt(attempt)
    await repository.recordAttempt(retry)
    expect(await createUserRepository(name).listAttempts()).toEqual([attempt, retry])
  })

  it('awards XP once across concurrent completions and deduplicates overlapping vocabulary', async () => {
    const name = crypto.randomUUID()
    const repository = createUserRepository(name)
    const otherTab = createUserRepository(name)
    const progress = { lessonId: 'greetings', completedAt }
    const results = await Promise.all([
      repository.completeLesson(progress, ['po', 'jo', 'po']),
      otherTab.completeLesson(progress, ['po', 'jo']),
    ])
    expect(results.map(({ earnedXp }) => earnedXp).sort((a, b) => a - b)).toEqual([0, 10])
    expect(results.reduce((sum, result) => sum + result.newWords, 0)).toBe(2)
    expect(await repository.completeLesson({ ...progress, lessonId: 'first-conversations' }, ['po', 'pershendetje']))
      .toEqual({ earnedXp: 10, newWords: 1 })
    const reopened = createUserRepository(name)
    expect((await reopened.listProgress()).map(({ xp }) => xp)).toEqual([10, 10])
    expect((await reopened.listFlashcards()).map(({ vocabularyId }) => vocabularyId)).toEqual(['jo', 'pershendetje', 'po'])
  })

  it('reads existing v2 attempts, progress and reviewed cards without awarding retroactive XP', async () => {
    const name = crypto.randomUUID()
    const attempt = { id: 'legacy', lessonId: 'greetings', exerciseId: 'greetings-hello', selectedIndex: 1, correct: true, createdAt: completedAt }
    const progress = { lessonId: 'greetings', completedAt }
    const card = { vocabularyId: 'po', reviewCount: 2, lastReviewedAt: completedAt, dueAt: completedAt }
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(name, 2)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('attempts', { keyPath: 'id' }).add(attempt)
        request.result.createObjectStore('progress', { keyPath: 'lessonId' }).add(progress)
        request.result.createObjectStore('flashcards', { keyPath: 'vocabularyId' }).add(card)
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => { request.result.close(); resolve() }
    })
    const repository = createUserRepository(name)
    expect(await repository.listAttempts()).toEqual([attempt])
    expect(await repository.listProgress()).toEqual([progress])
    expect(await repository.completeLesson(progress, ['po'])).toEqual({ earnedXp: 0, newWords: 0 })
    expect(await repository.listFlashcards()).toEqual([card])
  })
})
