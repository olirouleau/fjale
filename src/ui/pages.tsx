import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, Search, Zap } from 'lucide-react'
import type { UserRepository } from '../data/repository'
import type { Attempt, Curriculum, Flashcard, Lesson, UserProgress, Vocabulary } from '../domain/schemas'
import { LessonPlayer } from './LessonPlayer'
import { FavoriteButton } from './FavoriteButton'
import { BackupPanel } from './BackupPanel'

type PageProps = { curriculum: Curriculum; repository: UserRepository }
const storageError = 'Your local data could not be accessed. Try again or check your browser storage settings.'

function useUserData(repository: UserRepository, revision = 0) {
  const [data, setData] = useState<{ attempts: Attempt[]; progress: UserProgress[]; cards: Flashcard[] }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    void Promise.all([repository.listAttempts(), repository.listProgress(), repository.listFlashcards()])
      .then(([attempts, progress, cards]) => { if (active) setData({ attempts, progress, cards }) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [repository, revision])
  return { data, message: failed ? storageError : 'Loading your local data…', failed }
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return <div className="page-heading"><h1>{title}</h1><p>{children}</p></div>
}

function Empty({ children, failed = false }: { children: ReactNode; failed?: boolean }) {
  return <div className="panel empty" role={failed ? 'alert' : 'status'}>{children}</div>
}

function WordList({ words }: { words: readonly Vocabulary[] }) {
  return <ul className="panel word-list">{words.map((word) =>
    <li key={word.id}><strong lang="sq">{word.albanian}</strong><span>{word.english}</span></li>)}</ul>
}

export function Learn({ curriculum, repository }: PageProps) {
  const { data, message, failed } = useUserData(repository)
  const [active, setActive] = useState<Lesson>()
  const [completed, setCompleted] = useState<string[]>([])
  const [run, setRun] = useState(0)
  if (active) {
    return <>
      <button className="back" onClick={() => setActive(undefined)}><ArrowLeft size={16} /> All lessons</button>
      <div className="page-heading">
        <h1>{active.title}</h1>
        <ul className="lesson-objectives">{active.objectives.map((objective) => <li key={objective}>{objective}</li>)}</ul>
      </div>
      <details className="panel lesson-material">
        <summary>Vocabulary and examples</summary>
        <WordList words={active.vocabularyIds.flatMap((id) => curriculum.vocabulary.filter((word) => word.id === id))} />
        <ul className="lesson-examples">{active.examples.map((example) => <li key={example.albanian}>
          <strong lang="sq">{example.albanian}</strong>
          <span>{example.english}</span>
          {example.context && <small>{example.context}</small>}
        </li>)}</ul>
      </details>
      <LessonPlayer key={active.id + run} lesson={active} repository={repository} onRestart={() => setRun(run + 1)}
        onComplete={() => setCompleted((previous) => [...previous, active.id])} />
    </>
  }
  return <>
    <section className="hero">
      <div className="hero-copy">
        <h1>Learn Albanian<span>.</span></h1>
        <p>Start with everyday words and greetings.</p>
        <span className="hero-level">A1 <span>·</span> Beginner</span>
      </div>
      <span className="hero-letter" aria-hidden="true">Ë</span>
    </section>
    {!data ? <Empty failed={failed}>{message}</Empty> : curriculum.units.map((unit) => (
      <section className="unit" key={unit.id} aria-labelledby={'unit-' + unit.id}>
        <h2 id={'unit-' + unit.id}>{unit.title}</h2>
        {unit.lessons.map((lesson) => {
          const done = completed.includes(lesson.id) || data.progress.some((item) => item.lessonId === lesson.id)
          return <button className="panel lesson-card" key={lesson.id} onClick={() => setActive(lesson)}>
            <span className="card-icon">{done ? <Check size={23} /> : <BookOpen size={23} />}</span>
            <span className="lesson-copy"><strong>{lesson.title}</strong><span>{done ? 'Completed · Revisit lesson' : lesson.objectives[0]}</span></span>
            <ArrowRight className="lesson-arrow" size={20} aria-hidden="true" />
          </button>
        })}
      </section>
    ))}
  </>
}

export function Practice({ curriculum, repository }: PageProps) {
  const lessons = curriculum.units.flatMap((unit) => unit.lessons)
  const [active, setActive] = useState<Lesson>()
  const [run, setRun] = useState(0)
  return <>
    <Heading title="Practice">Repeat the questions from any available lesson.</Heading>
    {active ? <>
      <button className="back" onClick={() => setActive(undefined)}><ArrowLeft size={16} /> All practice sets</button>
      <LessonPlayer key={active.id + run} lesson={active} repository={repository} onRestart={() => setRun(run + 1)} />
    </> : lessons.map((lesson) => <button key={lesson.id} className="panel lesson-card" onClick={() => setActive(lesson)}>
      <span className="card-icon"><Zap size={23} /></span>
      <span className="lesson-copy"><strong>{lesson.title}</strong><span>{lesson.exercises.length} exercises</span></span>
      <ArrowRight className="lesson-arrow" size={20} aria-hidden="true" />
    </button>)}
  </>
}

function searchable(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

export function Dictionary({ vocabulary, repository, collection }: {
  vocabulary: readonly Vocabulary[]; repository: UserRepository; collection: boolean
}) {
  const [query, setQuery] = useState('')
  const { data, message, failed } = useUserData(repository)
  const cards = new Map(data?.cards.map((card) => [card.vocabularyId, card]))
  const [favoriteOnly, setFavoriteOnly] = useState(false)
  const [favorites, setFavorites] = useState<Record<string, boolean>>({})
  const isFavorite = (id: string) => favorites[id] ?? cards.get(id)?.favorite ?? false
  const search = searchable(query.trim())
  const results = vocabulary.filter((word) => (!collection || cards.has(word.id)) &&
    (!favoriteOnly || isFavorite(word.id)) &&
    [word.albanian, word.english].some((value) => searchable(value).includes(search)))
  return <>
    <Heading title={collection ? 'My vocabulary' : 'Dictionary'}>
      {collection ? 'Words saved from your completed lessons.' : 'Look up words from the draft curriculum in Albanian or English.'}
    </Heading>
    <nav className="lesson-actions dictionary-views" aria-label="Dictionary views">
      <a className={collection ? 'option' : 'primary'} aria-current={collection ? undefined : 'page'} href="#/dictionary">All words</a>
      <a className={collection ? 'primary' : 'option'} aria-current={collection ? 'page' : undefined} href="#/dictionary/my-words">My vocabulary</a>
    </nav>
    {collection && !data ? <Empty failed={failed}>{message}</Empty> :
      collection && !cards.size ? <Empty>Finish a <a href="#/learn">lesson</a> to save your first words.</Empty> : <>
        <label className="search panel">
          <Search size={19} aria-hidden="true" />
          <input type="search" aria-label="Search dictionary" placeholder="Search words" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        {collection && <label className="favorite-filter">
          <input type="checkbox" checked={favoriteOnly} onChange={(event) => setFavoriteOnly(event.target.checked)} />
          Favorites only
        </label>}
        {results.length ? <ul className="panel word-list dictionary-list">{results.map((word) => <li key={word.id}>
          <div><strong lang="sq">{word.albanian}</strong><span>{word.english}</span>
            {word.sentence && <details className="dictionary-example">
              <summary>Example</summary><p lang="sq">{word.sentence.albanian}</p><p>{word.sentence.english}</p>
            </details>}
          </div>
          {cards.has(word.id) && <FavoriteButton word={word} favorite={isFavorite(word.id)} repository={repository}
            onChange={(favorite) => setFavorites((previous) => ({ ...previous, [word.id]: favorite }))} />}
        </li>)}</ul> : <Empty>No matching words.</Empty>}
      </>}
  </>
}

export function Progress({ curriculum, repository }: PageProps) {
  const [revision, setRevision] = useState(0)
  const { data, message, failed } = useUserData(repository, revision)
  const lessons = curriculum.units.flatMap((unit) => unit.lessons)
  const completed = lessons.filter((lesson) => data?.progress.some((item) => item.lessonId === lesson.id))
  return <>
    <Heading title="Progress">Track your lessons, practice, and flashcards on this device.</Heading>
    {!data ? <Empty failed={failed}>{message}</Empty> : <>
      <dl className="stat-grid">
        <div className="panel stat"><dt>Total XP</dt><dd>{data.progress.reduce((sum, item) => sum + (item.xp ?? 0), 0)} XP</dd></div>
        <div className="panel stat"><dt>Lessons completed</dt><dd>{completed.length} / {lessons.length}</dd></div>
        <div className="panel stat"><dt>Answers submitted</dt><dd>{data.attempts.length}</dd></div>
        <div className="panel stat"><dt>Flashcards reviewed</dt><dd>{data.cards.filter((card) => card.reviewCount > 0).length}</dd></div>
      </dl>
      {!!completed.length && <section className="panel completion"><h2>Completed lessons</h2>
        <ul>{completed.map((lesson) => <li key={lesson.id}><Check size={17} aria-hidden="true" />{lesson.title}</li>)}</ul>
      </section>}
    </>}
    <BackupPanel repository={repository} onImport={() => setRevision((value) => value + 1)} />
  </>
}
