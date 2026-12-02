import { useEffect, useState } from 'react'
import { ArrowUpRight, BarChart3, BookOpen, BookOpenText, Layers3, Moon, Sun, Zap } from 'lucide-react'
import { curriculum } from '../content/curriculum'
import type { UserRepository } from '../data/repository'
import { Dictionary, Learn, Practice, Progress } from './pages'
import { Review } from './Review'

const tabs = [
  { id: 'learn', label: 'Learn', Icon: BookOpen },
  { id: 'review', label: 'Review', Icon: Layers3 },
  { id: 'practice', label: 'Practice', Icon: Zap },
  { id: 'dictionary', label: 'Dictionary', Icon: BookOpenText },
  { id: 'progress', label: 'Progress', Icon: BarChart3 },
] as const
type Tab = (typeof tabs)[number]['id']
type Theme = 'light' | 'dark'

function currentRoute() {
  return location.hash
}

function tabForRoute(route: string): Tab {
  if (route === '#/dictionary/my-words') return 'dictionary'
  return tabs.find(({ id }) => route === '#/' + id)?.id ?? 'learn'
}

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('fjale-theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* Browser storage can be disabled. */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function App({ repository }: { repository: UserRepository }) {
  const [route, setRoute] = useState(currentRoute)
  const tab = tabForRoute(route)
  const [theme, setTheme] = useState(initialTheme)
  useEffect(() => {
    const onNavigate = () => {
      setRoute(currentRoute())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      theme === 'dark' ? '#181416' : '#f8f5f1')
    try { localStorage.setItem('fjale-theme', theme) } catch { /* Keep the in-memory preference. */ }
  }, [theme])

  return (
    <>
      <header className="site-header">
        <div className="frame flex items-center justify-between gap-4">
          <a className="brand flex items-center gap-3" href="#/learn" aria-label="Fjalë home">
            <img width="38" height="38" src={import.meta.env.BASE_URL + 'icon.svg'} alt="" />
            <span>Fjalë<span className="brand-period">.</span></span>
          </a>
          <div className="flex items-center gap-3">
            <span className="language-label" lang="sq">Shqip</span>
            <button className="icon-button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </div>
      </header>
      <main className="frame main-content" key={tab}>
        {tab === 'learn' && <Learn curriculum={curriculum} repository={repository} />}
        {tab === 'review' && <Review curriculum={curriculum} repository={repository} />}
        {tab === 'practice' && <Practice curriculum={curriculum} repository={repository} />}
        {tab === 'dictionary' && <Dictionary key={route} vocabulary={curriculum.vocabulary} repository={repository}
          collection={route === '#/dictionary/my-words'} />}
        {tab === 'progress' && <Progress curriculum={curriculum} repository={repository} />}
        <footer className="page-footer"><span>Fjalë · Albanian learning</span><span>Draft curriculum <ArrowUpRight size={13} aria-hidden="true" /></span></footer>
      </main>
      <nav className="bottom-nav" aria-label="Main navigation">
        <div className="frame nav-grid">
          {tabs.map(({ id, label, Icon }) => (
            <a key={id} href={'#/' + id} aria-current={tab === id ? 'page' : undefined}>
              <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.8} aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </div>
      </nav>
    </>
  )
}
