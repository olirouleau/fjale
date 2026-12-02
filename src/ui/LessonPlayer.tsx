import { useEffect, useRef, useState } from 'react'
import type { CompletionResult, UserRepository } from '../data/repository'
import { conversationNode, exampleAnswer, gradeExercise, summarize, type Grade, type Outcome } from '../domain/lessonEngine'
import type { AnswerSubmission, Exercise, Lesson } from '../domain/schemas'

const saveError = 'Could not save to this browser. Try again.'

type Props = {
  lesson: Lesson
  repository: UserRepository
  onComplete?: () => void
  onRestart?: () => void
}

export function LessonPlayer({ lesson, repository, onComplete, onRestart }: Props) {
  const [sessionId] = useState(() => crypto.randomUUID())
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  const [nodeId, setNodeId] = useState<string>()
  const [turn, setTurn] = useState(1)
  const [previousTurnWrong, setPreviousTurnWrong] = useState(false)
  const [completion, setCompletion] = useState<CompletionResult>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const saving = useRef(false)
  const index = outcomes.length
  const exercise = lesson.exercises[index]
  const total = lesson.exercises.length

  function advance(grade?: Grade) {
    if (grade?.next) {
      setNodeId(grade.next)
      setTurn(turn + 1)
      setPreviousTurnWrong(previousTurnWrong || !grade.correct)
      return
    }
    setOutcomes([...outcomes, !grade ? 'skipped' : grade.correct && !previousTurnWrong ? 'correct' : 'incorrect'])
    setNodeId(undefined)
    setTurn(1)
    setPreviousTurnWrong(false)
  }

  async function finish() {
    if (saving.current || !onComplete) return
    saving.current = true
    setPending(true)
    setError(false)
    try {
      setCompletion(await repository.completeLesson({
        lessonId: lesson.id, completedAt: new Date().toISOString(),
      }, lesson.vocabularyIds))
      onComplete()
    } catch { setError(true) } finally {
      saving.current = false
      setPending(false)
    }
  }

  if (!exercise) {
    const summary = summarize(outcomes)
    const allSkipped = summary.skipped === total
    return <section className="panel quiz" aria-labelledby="session-summary">
      <h2 id="session-summary">{completion ? 'Lesson complete' : onComplete ? 'Lesson summary' : 'Practice complete'}</h2>
      <dl className="lesson-summary">
        <div><dt>Correct</dt><dd>{summary.correct}</dd></div>
        <div><dt>Incorrect</dt><dd>{summary.incorrect}</dd></div>
        <div><dt>Skipped</dt><dd>{summary.skipped}</dd></div>
        {completion && <div><dt>XP earned</dt><dd>{completion.earnedXp} XP</dd></div>}
      </dl>
      {completion ? <>
        <p role="status">{completion.newWords ? `${completion.newWords} new vocabulary entries saved.` : 'Your vocabulary collection is up to date.'}</p>
        <div className="lesson-actions">
          <a className="primary" href="#/dictionary/my-words">My vocabulary</a>
          <a className="option" href="#/review">Go to Review</a>
        </div>
      </> : onComplete && !allSkipped ?
        <button className="primary" disabled={pending} onClick={() => void finish()}>Finish lesson</button> : <>
          {onComplete && <p>Continue after answering at least one exercise to finish this lesson.</p>}
          <button className="primary" onClick={onRestart}>{onComplete ? 'Try lesson again' : 'Practice again'}</button>
        </>}
      {error && <p role="alert">{saveError}</p>}
    </section>
  }

  return <section className="panel quiz" aria-label="Lesson exercises">
    <div className="quiz-count">Exercise {index + 1} of {total}{exercise.kind === 'conversation' && ` · Turn ${turn}`}</div>
    <progress className="lesson-progress" aria-label="Exercises completed" value={index} max={total} />
    <ExerciseStep key={exercise.id + ':' + (nodeId ?? '')} exercise={exercise} nodeId={nodeId}
      shouldFocus={index > 0 || turn > 1} onAdvance={advance} onGrade={async (answer) => {
        const result = gradeExercise(exercise, answer, nodeId)
        await repository.recordAttempt({
          id: crypto.randomUUID(), sessionId, lessonId: lesson.id, exerciseId: exercise.id, kind: exercise.kind,
          answer, correct: result.correct, createdAt: new Date().toISOString(),
          vocabularyIds: exercise.vocabularyIds, grammarConcepts: exercise.grammarConcepts,
          ...(exercise.kind === 'conversation' && { conversationNodeId: nodeId ?? exercise.start }),
        })
        return result
      }} />
  </section>
}

function ExerciseStep({ exercise, nodeId, shouldFocus, onGrade, onAdvance }: {
  exercise: Exercise
  nodeId?: string
  shouldFocus: boolean
  onGrade: (answer: AnswerSubmission) => Promise<Grade>
  onAdvance: (grade?: Grade) => void
}) {
  const [text, setText] = useState('')
  const [tiles, setTiles] = useState<number[]>([])
  const [grade, setGrade] = useState<Grade>()
  const [revealed, setRevealed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLParagraphElement>(null)
  const entry = useRef<HTMLInputElement>(null)
  const saving = useRef(false)
  const locked = pending || !!grade

  useEffect(() => {
    if (shouldFocus) heading.current?.focus()
  }, [shouldFocus])
  useEffect(() => {
    if (grade) feedback.current?.focus()
  }, [grade])

  async function submit(answer: AnswerSubmission) {
    if (saving.current || grade) return
    saving.current = true
    setPending(true)
    setError(false)
    try { setGrade(await onGrade(answer)) } catch { setError(true) } finally {
      saving.current = false
      setPending(false)
    }
  }

  function retry() {
    setGrade(undefined)
    setRevealed(false)
    heading.current?.focus()
  }

  function insertLetter(letter: string) {
    const input = entry.current
    const start = input?.selectionStart ?? text.length
    const end = input?.selectionEnd ?? start
    if (text.length - (end - start) >= 300) return
    setText(text.slice(0, start) + letter + text.slice(end))
    input?.focus()
    requestAnimationFrame(() => input?.setSelectionRange(start + letter.length, start + letter.length))
  }

  return <>
    <h2 ref={heading} tabIndex={-1}>{exercise.prompt}</h2>
    {exercise.kind === 'multiple-choice' && <div className="options">
      {exercise.options.map((option, index) =>
        <button key={option} className="option" disabled={locked} onClick={() => void submit(index)}>{option}</button>)}
    </div>}
    {exercise.kind === 'conversation' && <>
      <p className="conversation-line" lang="sq">{conversationNode(exercise, nodeId).line}</p>
      <div className="options">
        {conversationNode(exercise, nodeId).choices.map((choice) =>
          <button key={choice.id} className="option" lang="sq" disabled={locked} onClick={() => void submit(choice.id)}>{choice.text}</button>)}
      </div>
    </>}
    {exercise.kind === 'word-arrangement' && <>
      <p className="tile-instruction">Tap words to arrange them. Tap a placed word to remove it.</p>
      <div className="lesson-actions tile-row" role="group" aria-label="Your word order">
        {tiles.length ? tiles.map((index) =>
          <button key={index} className="option" lang="sq" disabled={locked}
            aria-label={`Remove ${exercise.tiles[index]}`} onClick={() => setTiles(tiles.filter((tile) => tile !== index))}>
            {exercise.tiles[index]}
          </button>) : <span>Your words will appear here.</span>}
      </div>
      <div className="lesson-actions" role="group" aria-label="Available words">
        {exercise.tiles.map((word, index) =>
          <button key={index} className="option" lang="sq" disabled={locked || tiles.includes(index)}
            onClick={() => setTiles([...tiles, index])}>{word}</button>)}
      </div>
      {!grade && <button className="primary answer-submit" disabled={pending || tiles.length !== exercise.tiles.length}
        onClick={() => void submit(tiles.map((index) => exercise.tiles[index]!))}>Check answer</button>}
    </>}
    {'answerLanguage' in exercise && <form onSubmit={(event) => {
      event.preventDefault()
      if (text.trim()) void submit(text.trim())
    }}>
      <label className="answer-label" htmlFor="lesson-answer">Your answer {exercise.answerLanguage === 'sq' ? 'in Albanian' : 'in English'}</label>
      <input id="lesson-answer" className="answer-input" ref={entry} value={text} maxLength={300}
        onChange={(event) => setText(event.target.value)} spellCheck={false} autoComplete="off"
        lang={exercise.answerLanguage} disabled={locked} />
      {!grade && <div className="lesson-actions answer-submit">
        {exercise.answerLanguage === 'sq' && ['ë', 'ç', 'Ë', 'Ç'].map((letter) =>
          <button className="option" key={letter} type="button" disabled={pending}
            aria-label={`Insert ${letter}`} onClick={() => insertLetter(letter)}>{letter}</button>)}
        <button className="primary" disabled={pending || !text.trim()}>Check answer</button>
      </div>}
    </form>}
    {exercise.hint && !grade && <details className="exercise-detail"><summary>Hint</summary><p>{exercise.hint}</p></details>}
    {grade && <>
      <p className="exercise-feedback" data-correct={grade.correct} role="status" tabIndex={-1} ref={feedback}>{grade.feedback}</p>
      {exercise.explanation && <p className="grammar-note">{exercise.explanation}</p>}
      {!grade.correct && !revealed && <button className="back" onClick={() => setRevealed(true)}>Show an example answer</button>}
      {revealed && <p role="status">Example answer: {exampleAnswer(exercise, nodeId)}</p>}
    </>}
    <div className="lesson-actions exercise-actions">
      {grade && <button className="primary" onClick={() => onAdvance(grade)}>
        {grade.next ? 'Continue conversation' : 'Continue'}
      </button>}
      {grade && !grade.correct && <button className="option" onClick={retry}>Retry</button>}
      {!grade?.correct && <button className="back" disabled={pending} onClick={() => onAdvance()}>
        {exercise.kind === 'conversation' ? 'Skip conversation' : 'Skip exercise'}
      </button>}
    </div>
    {error && <p role="alert">{saveError}</p>}
  </>
}
