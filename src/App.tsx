import { ArrowUpRight, CircleAlert, Menu } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Welcome } from './components/Welcome'
import { Composer } from './components/Composer'
import { Results } from './components/Results'
import { Library } from './components/Library'
import { ConnectionDialog } from './components/ConnectionDialog'
import { getConnection, streamResearch } from './lib/api'
import { loadHistory, storeHistory } from './lib/storage'
import { formatAnswer } from './lib/format'
import type { Connection, Focus, Mode, Recency, Research } from './lib/types'

export default function App() {
  const [history, setHistory] = useState<Research[]>(loadHistory)
  const [current, setCurrent] = useState<Research | null>(null)
  const [view, setView] = useState<'research' | 'library'>('research')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<Mode>('deep')
  const [focus, setFocus] = useState<Focus>('web')
  const [recency, setRecency] = useState<Recency>('any')
  const [connection, setConnection] = useState<Connection | null>(null)
  const [connectionError, setConnectionError] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [storageError, setStorageError] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const deleteDialog = useRef<HTMLDialogElement>(null)
  const controller = useRef<AbortController | null>(null)
  const runId = useRef(0)
  const startingId = useRef<number | null>(null)

  const refreshConnection = useCallback(async () => {
    try { setConnection(await getConnection()); setConnectionError('') }
    catch (err) { setConnection(null); setConnectionError(err instanceof Error ? err.message : 'Backend unavailable.') }
  }, [])
  useEffect(() => { void refreshConnection() }, [refreshConnection])
  useEffect(() => { setStorageError(!storeHistory(history)) }, [history])
  useEffect(() => {
    if (!busy) return
    const start = Date.now(); setSeconds(0)
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [busy])
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => { if (deleteId) deleteDialog.current?.showModal(); else deleteDialog.current?.close() }, [deleteId])

  const stop = useCallback(() => {
    runId.current += 1; startingId.current = null; controller.current?.abort(); setBusy(false)
    setCurrent(prev => prev ? { ...prev, activities: prev.activities.map(a => a.status === 'running' ? { ...a, status: 'error', label: 'Stopped', detail: 'Research was stopped.' } : a) } : prev)
  }, [])
  const newResearch = useCallback(() => {
    stop(); setCurrent(null); setView('research'); setError(''); setQuery(''); setSidebarOpen(false)
    setTimeout(() => document.getElementById('research-query')?.focus(), 0)
  }, [stop])
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key === 'k') { event.preventDefault(); newResearch() } }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [newResearch])

  async function startResearch(text = query, context = current?.answer ? `Question: ${current.query}\nAnswer: ${current.answer}` : '') {
    const cleanQuery = text.trim()
    if (cleanQuery.length < 3 || busy || startingId.current !== null) return
    const id = ++runId.current
    startingId.current = id
    let config = connection
    try { config = await getConnection() }
    catch (err) {
      if (runId.current !== id) return
      startingId.current = null
      setConnectionError(err instanceof Error ? err.message : 'Backend unavailable.'); setSettingsOpen(true); return
    }
    if (runId.current !== id) return
    startingId.current = null
    setConnection(config); setConnectionError('')
    if (config.missing.length) { setSettingsOpen(true); return }
    const abort = new AbortController(); controller.current = abort
    const item: Research = { id: crypto.randomUUID(), query: cleanQuery, answer: '', sources: [], activities: [], createdAt: new Date().toISOString(), mode, focus, recency, elapsed: 0, model: config.model, saved: false }
    setCurrent(item); setBusy(true); setError(''); setView('research'); setQuery(''); setSeconds(0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    try {
      await streamResearch({ query: cleanQuery, mode, focus, recency, context }, config.session_token, abort.signal, event => {
        if (runId.current !== id) return
        if (event.type === 'activity') {
          const { type: _type, ...activity } = event
          const existing = item.activities.findIndex(a => a.id === activity.id)
          item.activities = existing < 0 ? [...item.activities, activity] : item.activities.map((a, i) => i === existing ? activity : a)
        } else if (event.type === 'sources') item.sources = event.sources
        else if (event.type === 'result') {
          item.answer = formatAnswer(event.answer, event.sources); item.sources = event.sources; item.model = event.model; item.elapsed = event.elapsed
          setHistory(prev => [item, ...prev.filter(h => h.id !== item.id)].slice(0, 40))
        }
        setCurrent({ ...item })
      })
    } catch (err) {
      if (runId.current === id && !abort.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
        setCurrent(prev => prev ? { ...prev, activities: prev.activities.map(a => a.status === 'running' ? { ...a, status: 'error', label: 'Research interrupted' } : a) } : prev)
      }
    } finally { if (runId.current === id) setBusy(false) }
  }
  function selectItem(item: Research) { stop(); setCurrent(item); setView('research'); setSidebarOpen(false); setError(''); setQuery('') }
  function toggleSave() {
    if (!current) return
    const updated = { ...current, saved: !current.saved }
    setCurrent(updated); setHistory(prev => prev.map(h => h.id === updated.id ? updated : h))
  }
  const composer = <Composer query={query} setQuery={setQuery} mode={mode} setMode={setMode} focus={focus} setFocus={setFocus} recency={recency} setRecency={setRecency} busy={busy} onSubmit={() => void startResearch()} onStop={stop} compact={!!current} />

  return <div className="app-shell">
    <Sidebar view={view} history={history} activeId={current?.id} connection={connection} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onNew={newResearch} onLibrary={() => { stop(); setView('library'); setSidebarOpen(false) }} onSelect={selectItem} onSettings={() => setSettingsOpen(true)} />
    <main className="main-panel">
      <header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={21} /></button><span>Workspace</span><span className="breadcrumb-divider">/</span><span>{view === 'library' ? 'Library' : current ? 'Research' : 'New research'}</span></div><a href="https://github.com/Horizon733/Agentic-Trends-research-AI" target="_blank" rel="noreferrer" className="github-link"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 .9A11.1 11.1 0 0 0 8.5 22.5c.55.1.76-.24.76-.54v-2.07c-3.1.68-3.76-1.32-3.76-1.32-.5-1.28-1.23-1.62-1.23-1.62-1-.69.08-.67.08-.67 1.11.08 1.7 1.14 1.7 1.14.99 1.69 2.59 1.2 3.22.92.1-.72.39-1.2.7-1.48-2.48-.28-5.08-1.24-5.08-5.5 0-1.22.44-2.22 1.14-3-.12-.28-.5-1.41.11-2.94 0 0 .94-.3 3.05 1.14a10.65 10.65 0 0 1 5.55 0c2.12-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.66.11 2.94.71.78 1.14 1.78 1.14 3 0 4.28-2.6 5.22-5.09 5.5.4.35.75 1.03.75 2.07v3.03c0 .3.2.65.76.54A11.1 11.1 0 0 0 12 .9Z" /></svg><span>View reference</span><ArrowUpRight size={14} /></a></header>
      {storageError && <div className="storage-notice" role="status"><CircleAlert size={15} />Browser storage is full or unavailable. Download important research before closing this tab.</div>}
      {view === 'library' ? <Library history={history} onSelect={selectItem} onDelete={setDeleteId} onNew={newResearch} /> : current ? <Results key={current.id} item={current} busy={busy} error={error} seconds={seconds} onSave={toggleSave} onRetry={() => void startResearch(current.query, '')}>{composer}</Results> : <Welcome onSuggestion={text => { setQuery(text); document.getElementById('research-query')?.focus() }}>{composer}</Welcome>}
    </main>
    {settingsOpen && <ConnectionDialog connection={connection} error={connectionError} onClose={() => setSettingsOpen(false)} onRefresh={refreshConnection} />}
    <dialog ref={deleteDialog} className="delete-dialog" onCancel={() => setDeleteId(null)}><h2>Delete this research?</h2><p>This removes the answer and its sources from this browser.</p><div><button className="secondary-button" onClick={() => setDeleteId(null)}>Keep research</button><button className="primary-button" onClick={() => { setHistory(prev => prev.filter(h => h.id !== deleteId)); if (current?.id === deleteId) setCurrent(null); setDeleteId(null) }}>Delete research</button></div></dialog>
  </div>
}
