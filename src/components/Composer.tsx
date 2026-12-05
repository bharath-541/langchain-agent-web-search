import { ArrowUp, ChevronDown, Globe2, GraduationCap, Layers, Newspaper, SlidersHorizontal, Square } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Focus, Mode, Recency } from '../lib/types'

type Props = {
  query: string; setQuery: (v: string) => void; mode: Mode; setMode: (v: Mode) => void;
  focus: Focus; setFocus: (v: Focus) => void; recency: Recency; setRecency: (v: Recency) => void;
  busy: boolean; onSubmit: () => void; onStop: () => void; compact?: boolean;
}
export function Composer(p: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const FocusIcon = p.focus === 'news' ? Newspaper : p.focus === 'academic' ? GraduationCap : Globe2
  return <div className={`composer-area ${p.compact ? 'compact' : ''}`}>
    <form className="composer" onSubmit={e => { e.preventDefault(); p.onSubmit() }}>
      <label className="sr-only" htmlFor="research-query">Research question</label>
      <textarea ref={input} id="research-query" value={p.query} maxLength={500} onChange={e => p.setQuery(e.target.value)}
        placeholder={p.compact ? 'Ask a follow-up question…' : 'What would you like to explore?'} disabled={p.busy}
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!p.busy) p.onSubmit() } }} rows={p.compact ? 2 : 3} />
      <div className="composer-toolbar">
        <div className="composer-controls">
          <label className="select-control"><FocusIcon size={17} /><span className="sr-only">Source focus</span>
            <select value={p.focus} onChange={e => p.setFocus(e.target.value as Focus)} disabled={p.busy} aria-label="Source focus">
              <option value="web">Search the web</option><option value="news">News sources</option><option value="academic">Academic sources</option>
            </select><ChevronDown size={12} />
          </label>
          <span className="control-divider" />
          <label className="select-control"><Layers size={17} /><span className="sr-only">Research depth</span>
            <select value={p.mode} onChange={e => p.setMode(e.target.value as Mode)} disabled={p.busy} aria-label="Research depth">
              <option value="deep">Deep research</option><option value="quick">Quick research</option>
            </select><ChevronDown size={12} />
          </label>
          <button type="button" className={`icon-button filter-button ${filtersOpen || p.recency !== 'any' ? 'selected' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-label="Search filters" aria-expanded={filtersOpen}><SlidersHorizontal size={16} /></button>
        </div>
        {p.busy ? <button type="button" className="submit-button stop" onClick={p.onStop} aria-label="Stop research"><Square size={15} fill="currentColor" /></button>
          : <button className="submit-button" type="submit" disabled={p.query.trim().length < 3} aria-label="Start research"><ArrowUp size={22} strokeWidth={1.8} /></button>}
      </div>
      {filtersOpen && <div className="composer-filters"><label htmlFor="recency">Published</label><select id="recency" value={p.recency} onChange={e => p.setRecency(e.target.value as Recency)} disabled={p.busy}>
        <option value="any">Any time</option><option value="day">Past 24 hours</option><option value="week">Past week</option><option value="month">Past month</option><option value="year">Past year</option>
      </select><span>Applied to every search</span></div>}
    </form>
    <div className="composer-hint"><span>{p.recency !== 'any' ? `Searching the past ${p.recency}` : p.mode === 'deep' ? 'A little more digging. A clearer picture.' : 'A focused search for a quick answer.'}</span><span><kbd>↵</kbd> to research <span className="hint-divider">·</span> <kbd>shift ↵</kbd> new line</span></div>
  </div>
}
