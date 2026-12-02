import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Layers3 } from 'lucide-react'
import type { UserRepository } from '../data/repository'
import { ratings, reviewQueue, reviewStats, type CardFormat, type Direction, type Rating, type ReviewEvent, type ReviewMode } from '../domain/review'
import type { Curriculum, Flashcard, Vocabulary } from '../domain/schemas'
import { FavoriteButton } from './FavoriteButton'

const modes: Record<ReviewMode, string> = {
  due: 'Due today', weak: 'Weak words', recent: 'Recent words', topic: 'By topic', random: 'Random words', favorites: 'Favorites',
}
const directions: Record<Direction, string> = { 'sq-en': 'Albanian → English', 'en-sq': 'English → Albanian' }
const labels: Record<Rating, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' }
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const emptyMessages: Record<ReviewMode, string> = {
  due: 'No cards are due right now. Pick a manual review mode to keep practicing.',
  weak: 'Words you last rated Again or Hard will appear here.',
  recent: 'Words saved in the past seven days will appear here.',
  topic: 'Finish a lesson in this topic to save its words.',
  random: 'Finish a lesson to save your first words.',
  favorites: 'Mark a saved word as a favorite to practice it here.',
}
const storageError = 'Review data could not be saved or loaded. Try again.'

type Session = { id: string; words: Vocabulary[]; mode: ReviewMode; direction: Direction; format: CardFormat }
type ReviewData = { cards: Flashcard[]; events: ReviewEvent[] }

export function Review({ curriculum, repository }: { curriculum: Curriculum; repository: UserRepository }) {
  const [data, setData] = useState<ReviewData>()
  const [revision, setRevision] = useState(0)
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [mode, setMode] = useState<ReviewMode>('due')
  const [direction, setDirection] = useState<Direction>('sq-en')
  const [format, setFormat] = useState<CardFormat>('word')
  const [length, setLength] = useState('10')
  const topics = curriculum.units.flatMap((unit) => unit.lessons)
  const [topic, setTopic] = useState(topics[0]?.id ?? '')
  const [session, setSession] = useState<Session>()
  const activeTopic = topics.find((lesson) => lesson.id === topic)

  useEffect(() => {
    let active = true
    void Promise.all([repository.listFlashcards(), repository.listReviews(), repository.listProgress()])
      .then(([cards, events, progress]) => {
        if (!active) return
        const completed = new Map(progress.map(({ lessonId, completedAt }) => [lessonId, completedAt]))
        const learned = new Map<string, string>()
        for (const lesson of curriculum.units.flatMap((unit) => unit.lessons)) {
          const timestamp = completed.get(lesson.id)
          if (!timestamp) continue
          for (const id of lesson.vocabularyIds) {
            const earlier = learned.get(id)
            if (!earlier || Date.parse(timestamp) < Date.parse(earlier)) learned.set(id, timestamp)
          }
        }
        setFailed(false)
        setData({ cards: cards.map((card) => ({ ...card, introducedAt: card.introducedAt ?? learned.get(card.vocabularyId) })), events })
      })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [curriculum, repository, revision])

  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = window.setInterval(update, 30_000)
    window.addEventListener('focus', update)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', update) }
  }, [])

  const words = new Map(curriculum.vocabulary.map((word) => [word.id, word]))
  const knownCards = data?.cards.filter((card) => words.has(card.vocabularyId)) ?? []
  const eligibleCards = knownCards.filter((card) => format === 'word' || words.get(card.vocabularyId)?.sentence)
  const topicIds = new Set(activeTopic?.vocabularyIds)
  const dueCount = reviewQueue(knownCards, { mode: 'due', now }).length
  const eligible = reviewQueue(eligibleCards, { mode, now, topicIds, random: () => 0 }).length
  const nextDue = knownCards.reduce((earliest, card) => Math.min(earliest, Date.parse(card.dueAt)), Infinity)

  function start() {
    const cards = reviewQueue(eligibleCards, { mode, now: new Date(), topicIds, limit: length ? Number(length) : undefined })
    const queuedWords = cards.flatMap((card) => {
      const word = words.get(card.vocabularyId)
      return word ? [word] : []
    })
    if (queuedWords.length) setSession({ id: crypto.randomUUID(), words: queuedWords, mode, direction, format })
  }

  function leaveSession() {
    setSession(undefined)
    setNow(new Date())
    setData(undefined)
    setRevision((value) => value + 1)
  }

  return <>
    <div className="page-heading">
      <h1>Review</h1>
      <p>Recall words and sentences from your completed lessons.</p>
    </div>
    {session && data ? <ReviewSession session={session} cards={data.cards} repository={repository} onClose={leaveSession} /> :
      failed ? <div className="panel empty" role="alert">{storageError}</div> :
      !data ? <div className="panel empty" role="status">Loading your review queue…</div> :
      !knownCards.length ? <div className="panel empty">Complete a <a href="#/learn">lesson</a> to unlock your first cards.</div> : <>
        <section className="panel review-setup" aria-labelledby="review-setup-title">
          <div className="review-heading">
            <span className="card-icon"><Layers3 size={23} aria-hidden="true" /></span>
            <div><h2 id="review-setup-title">{dueCount} {dueCount === 1 ? 'card' : 'cards'} due</h2>
              <p>{dueCount === 0 ? `Next review ${dateTime.format(nextDue)}` : 'Due and overdue words are ready to review.'}</p></div>
          </div>
          <div className="review-controls">
            <label>Review mode<select value={mode} onChange={(event) => setMode(event.target.value as ReviewMode)}>
              {Object.entries(modes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            {mode === 'topic' && <label>Topic<select value={topic} onChange={(event) => setTopic(event.target.value)}>
              {topics.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select></label>}
            <label>Direction<select value={direction} onChange={(event) => setDirection(event.target.value as Direction)}>
              {Object.entries(directions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            <label>Card format<select value={format} onChange={(event) => setFormat(event.target.value as CardFormat)}>
              <option value="word">Words and phrases</option><option value="sentence">Example sentences</option>
            </select></label>
            <label>Session length<select value={length} onChange={(event) => setLength(event.target.value)}>
              <option value="">All available</option><option value="5">5 cards</option><option value="10">10 cards</option>
              <option value="20">20 cards</option>
            </select></label>
          </div>
          {!eligible && <p>{format === 'sentence' && reviewQueue(knownCards, { mode, now, topicIds }).length
            ? 'There are no example sentences for these cards yet.' : emptyMessages[mode]}</p>}
          <div className="lesson-actions">
            <button className="primary" disabled={!eligible} onClick={start}>Start review</button>
            <a className="option" href="#/dictionary/my-words">My vocabulary</a>
          </div>
        </section>
        <ReviewHistory events={data.events} words={words} />
      </>}
  </>
}

function ReviewSession({ session, cards, repository, onClose }: {
  session: Session; cards: Flashcard[]; repository: UserRepository; onClose: () => void
}) {
  const [events, setEvents] = useState<ReviewEvent[]>([])
  const [ended, setEnded] = useState(false)
  const word = session.words[events.length]
  if (ended || !word) {
    const stats = reviewStats(events)
    return <section className="panel quiz" aria-labelledby="review-summary">
      <h2 id="review-summary">Review complete</h2>
      <p>{events.length} of {session.words.length} cards rated · {modes[session.mode]}</p>
      <dl className="lesson-summary">
        {ratings.map((rating) => <div key={rating}><dt>{labels[rating]}</dt><dd>{stats[rating]}</dd></div>)}
      </dl>
      <button className="primary" onClick={onClose}>Back to review</button>
    </section>
  }

  return <ReviewCard key={word.id} word={word} favorite={cards.find((card) => card.vocabularyId === word.id)?.favorite ?? false}
    index={events.length} session={session} repository={repository}
    onRated={(event) => setEvents((previous) => [...previous, event])}
    onEnd={() => { if (events.length) setEnded(true); else onClose() }} />
}

function ReviewCard({ word, favorite, index, session, repository, onRated, onEnd }: {
  word: Vocabulary; favorite: boolean; index: number; session: Session; repository: UserRepository;
  onRated: (event: ReviewEvent) => void; onEnd: () => void
}) {
  const [revealed, setRevealed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const locked = useRef(false)
  const requestIds = useRef<Partial<Record<Rating, string>>>({})
  const revealButton = useRef<HTMLButtonElement>(null)
  const firstRating = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (index > 0) revealButton.current?.focus()
  }, [index])
  useEffect(() => {
    if (revealed) firstRating.current?.focus()
  }, [revealed])

  async function rate(rating: Rating) {
    if (locked.current) return
    locked.current = true
    setSaving(true)
    setError(false)
    const id = requestIds.current[rating] ??= crypto.randomUUID()
    try {
      onRated(await repository.rateCard({
        id, sessionId: session.id, vocabularyId: word.id, rating,
        direction: session.direction, mode: session.mode, format: session.format,
      }))
    } catch { setError(true) } finally {
      locked.current = false
      setSaving(false)
    }
  }

  const source = session.format === 'sentence' && word.sentence ? word.sentence : word
  const albanianFirst = session.direction === 'sq-en'
  const question = albanianFirst ? source.albanian : source.english
  const answer = albanianFirst ? source.english : source.albanian
  return <>
    <button className="back" disabled={saving} onClick={onEnd}><ArrowLeft size={16} /> End session</button>
    <section className="panel flashcard adaptive-card" aria-label="Review card">
    <div className="review-card-meta">
      <span>Card {index + 1} of {session.words.length}</span>
      <FavoriteButton word={word} favorite={favorite} repository={repository} />
    </div>
    <progress className="lesson-progress" aria-label="Cards rated" max={session.words.length} value={index} />
    <button className="review-prompt" ref={revealButton} onClick={() => setRevealed(true)} disabled={revealed}
      aria-label={!revealed ? `${question} · Show answer` : undefined}>
      <span lang={albanianFirst ? 'sq' : 'en'}>{question}</span>
      {!revealed && <small>Tap to reveal</small>}
    </button>
    {!revealed ? <button className="primary" onClick={() => setRevealed(true)}>Show meaning</button> : <>
      <p className="review-answer" lang={albanianFirst ? 'en' : 'sq'} role="status">{answer}</p>
      {word.sentence && session.format === 'word' && <div className="review-example">
        <p lang="sq">{word.sentence.albanian}</p><p>{word.sentence.english}</p>
      </div>}
      <div className="review-ratings" role="group" aria-label="Rate recall">
        {ratings.map((rating) => <button key={rating} className={rating === 'good' ? 'primary' : 'option'}
          ref={rating === 'again' ? firstRating : undefined} disabled={saving} onClick={() => void rate(rating)}>
          {labels[rating]}
        </button>)}
      </div>
    </>}
    {error && <p role="alert">{storageError}</p>}
  </section>
  </>
}

function ReviewHistory({ events, words }: { events: ReviewEvent[]; words: Map<string, Vocabulary> }) {
  const [visible, setVisible] = useState(10)
  return <details className="panel lesson-material review-history">
    <summary>Review history ({events.length})</summary>
    {events.length ? <ul>{events.slice(0, visible).map((event) => <li key={event.id}>
      <strong lang="sq">{words.get(event.vocabularyId)?.albanian ?? event.vocabularyId}</strong>
      <span>{labels[event.rating]} · {modes[event.mode]} · {directions[event.direction]}</span>
      <time dateTime={event.reviewedAt}>{dateTime.format(new Date(event.reviewedAt))}</time>
      <span>Next review {dateTime.format(new Date(event.nextDueAt))}</span>
    </li>)}</ul> : <p>Your ratings will appear here after your first review.</p>}
    {visible < events.length && <button className="back" onClick={() => setVisible(visible + 10)}>Show more reviews</button>}
  </details>
}
