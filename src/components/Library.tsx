import { ArrowUpRight, BookOpen, Bookmark, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { relativeDate } from '../lib/storage'
import type { Research } from '../lib/types'

export function Library({ history, onSelect, onDelete, onNew }: {
  history: Research[]; onSelect: (item: Research) => void; onDelete: (id: string) => void; onNew: () => void;
}) {
  const [filter, setFilter] = useState('')
  const [savedOnly, setSavedOnly] = useState(true)
  const items = history.filter(item => (!savedOnly || item.saved) && item.query.toLowerCase().includes(filter.toLowerCase()))
  return <div className="library-page"><div className="library-heading"><BookOpen size={27} strokeWidth={1.5} /><h1>Your collection of clarity.</h1><p>Good research is worth keeping. Pick up where your curiosity left off.</p></div>
    <div className="library-tools"><div className="library-filter"><button className={savedOnly ? 'active' : ''} onClick={() => setSavedOnly(true)}><Bookmark size={14} />Saved</button><button className={!savedOnly ? 'active' : ''} onClick={() => setSavedOnly(false)}>All research</button></div><label className="library-search"><Search size={16} /><input placeholder="Find research…" value={filter} onChange={e => setFilter(e.target.value)} aria-label="Search library" /></label></div>
    {items.length ? <div className="library-list">{items.map(item => <div className="library-row" key={item.id}><button className="library-open" onClick={() => onSelect(item)}><span className="library-file"><BookOpen size={20} /></span><span><span className="library-row-meta">{relativeDate(item.createdAt)}<span>·</span>{item.sources.length} sources{item.saved && <Bookmark size={11} fill="currentColor" />}</span><h2>{item.query}</h2><p>{item.mode === 'deep' ? 'Deep research' : 'Quick research'} · {item.elapsed}s</p></span><ArrowUpRight size={18} /></button><button className="icon-button delete-research" onClick={() => onDelete(item.id)} aria-label={`Delete research: ${item.query}`} title="Delete from this browser"><Trash2 size={15} /></button></div>)}</div>
      : <div className="library-empty"><span><BookOpen size={30} strokeWidth={1.3} /></span><h2>{filter ? 'No research found.' : savedOnly ? 'Keep the discoveries that matter.' : 'Your first discovery is ahead.'}</h2><p>{filter ? 'Try a different search.' : savedOnly ? 'Save an answer with the bookmark icon. You’ll find it right here.' : 'Start with a question. Scout will take it from there.'}</p>{!filter && <button className="primary-button" onClick={onNew}>Start exploring<ArrowUpRight size={15} /></button>}</div>}
  </div>
}
