import type { z } from 'zod'
import type { AnswerSubmission, ConversationExercise, Exercise, answerPolicySchema } from './schemas'

type AnswerPolicy = z.infer<typeof answerPolicySchema>
export type Grade = { correct: boolean; feedback: string; next?: string | null }
export type Outcome = 'correct' | 'incorrect' | 'skipped'

const relaxed: Required<AnswerPolicy> = {
  capitalization: 'ignore', punctuation: 'ignore', diacritics: 'accept-with-feedback',
}

function normalize(text: string, policy: AnswerPolicy) {
  let value = text.normalize('NFC').trim().replace(/\s+/g, ' ')
  if (policy.capitalization !== 'strict') value = value.toLowerCase()
  if (policy.punctuation !== 'strict') value = value.replace(/\p{P}/gu, '').trim().replace(/\s+/g, ' ')
  if (policy.diacritics === 'accept-with-feedback') {
    value = value.replaceAll('ë', 'e').replaceAll('Ë', 'E').replaceAll('ç', 'c').replaceAll('Ç', 'C')
  }
  return value
}

export function gradeText(answer: string, accepted: readonly string[], policy: AnswerPolicy = {}): Grade {
  const standard = { ...policy, diacritics: 'strict' } as const
  const matches = (expected: string, rules: AnswerPolicy) => {
    const value = normalize(answer, rules)
    return value.length > 0 && value === normalize(expected, rules)
  }

  if (accepted.some((expected) => matches(expected, standard))) return { correct: true, feedback: 'Correct!' }
  const spelling = accepted.find((expected) => matches(expected, { ...standard, diacritics: 'accept-with-feedback' }))
  if (spelling) {
    const correct = policy.diacritics === 'accept-with-feedback'
    return {
      correct,
      feedback: correct ? 'Accepted. Standard spelling uses ë or ç here: ' + spelling :
        'Check the Albanian letters ë and ç. Standard spelling: ' + spelling,
    }
  }
  const mechanics = accepted.find((expected) => matches(expected, relaxed))
  if (mechanics) return { correct: false, feedback: 'Check spelling, capitalization, or punctuation: ' + mechanics }
  return { correct: false, feedback: 'Try again, or reveal an example answer.' }
}

export function conversationNode(exercise: ConversationExercise, nodeId = exercise.start) {
  const node = exercise.nodes.find((item) => item.id === nodeId)
  if (!node) throw new Error('Missing validated conversation node')
  return node
}

export function gradeExercise(exercise: Exercise, answer: AnswerSubmission, nodeId?: string): Grade {
  switch (exercise.kind) {
    case 'multiple-choice': {
      const correct = typeof answer === 'number' && exercise.correctIndices.includes(answer)
      return { correct, feedback: correct ? 'Correct!' : 'That choice doesn’t fit. Try again, or reveal an example answer.' }
    }
    case 'word-arrangement': {
      const correct = Array.isArray(answer) && exercise.acceptedOrders.some((order) =>
        order.length === answer.length && order.every((tile, index) => tile === answer[index]))
      return { correct, feedback: correct ? 'Correct!' : 'Check the word order and try again.' }
    }
    case 'conversation': {
      const choice = conversationNode(exercise, nodeId).choices.find((item) => item.id === answer)
      if (!choice) return { correct: false, feedback: 'Choose a reply to continue.' }
      return { correct: choice.correct, next: choice.next,
        feedback: choice.feedback ?? (choice.correct ? 'That reply fits!' : 'That reply doesn’t fit this situation.') }
    }
    default:
      return gradeText(typeof answer === 'string' ? answer : '', exercise.acceptedAnswers, exercise.normalization)
  }
}

export function exampleAnswer(exercise: Exercise, nodeId?: string): string {
  switch (exercise.kind) {
    case 'multiple-choice': return exercise.correctIndices.map((index) => exercise.options[index]).join(' / ')
    case 'word-arrangement': return exercise.acceptedOrders[0]?.join(' ') ?? ''
    case 'conversation': return conversationNode(exercise, nodeId).choices
      .filter((choice) => choice.correct).map((choice) => choice.text).join(' / ')
    default: return exercise.acceptedAnswers[0] ?? ''
  }
}

export function summarize(outcomes: readonly Outcome[]) {
  const correct = outcomes.filter((outcome) => outcome === 'correct').length
  const skipped = outcomes.filter((outcome) => outcome === 'skipped').length
  return { correct, skipped, incorrect: outcomes.length - correct - skipped }
}
