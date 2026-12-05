import { ArrowUpRight, BookOpen, Check, ChevronDown, FileText, Flame, Plus, Settings2, X } from 'lucide-react'
import { Spark } from './Brand'
import { relativeDate } from '../lib/storage'
import type { Connection, Research } from '../lib/types'

type Props = {
  view: 'research' | 'library'; history: Research[]; activeId?: string;
  connection: Connection | null; isOpen: boolean;
  onClose: () => void; onNew: () => void; onLibrary: () => void;
  onSelect: (item: Research) => void; onSettings: () => void;
}
export function Sidebar(p: Props) {
  const ready = p.connection?.firecrawl_configured && p.connection?.groq_configured
  return <>
    {p.isOpen && <button className="sidebar-backdrop" onClick={p.onClose} aria-label="Close navigation" />}
    <aside className={`sidebar ${p.isOpen ? 'is-open' : ''}`} aria-label="Workspace navigation">
      <div className="brand"><Spark size={34} /><span>Scout</span><button className="icon-button close-sidebar" onClick={p.onClose} aria-label="Close navigation"><X size={20} /></button></div>
      <button className="new-research" onClick={p.onNew}><Plus size={19} strokeWidth={1.7} />New research<span className="shortcut">⌘ K</span></button>
      <nav className="main-nav">
        <button className={p.view === 'research' ? 'nav-item active' : 'nav-item'} onClick={p.onNew}><FileText size={19} />Research</button>
        <button className={p.view === 'library' ? 'nav-item active' : 'nav-item'} onClick={p.onLibrary}><BookOpen size={19} />Library{p.history.some(h => h.saved) && <span className="count">{p.history.filter(h => h.saved).length}</span>}</button>
      </nav>
      <div className="history">
        <div className="sidebar-label">Recent research</div>
        {!p.history.length && <div className="history-empty"><span>Your next rabbit hole<br />starts here.</span><small>Research you finish will appear here.</small></div>}
        {p.history.slice(0, 8).map(item => <button key={item.id} className={`history-row ${item.id === p.activeId ? 'selected' : ''}`} onClick={() => p.onSelect(item)} title={item.query}>
          <FileText size={16} /><span><span className="history-title">{item.query}</span><small>{relativeDate(item.createdAt)}</small></span>
        </button>)}
      </div>
      <div className="sidebar-bottom">
        <button className={`connection-card ${ready ? 'connected' : ''}`} onClick={p.onSettings}>
          <Flame size={26} className="flame" fill="currentColor" strokeWidth={1.2} />
          <span><strong>{ready ? 'Firecrawl connected' : 'Connect Firecrawl'}</strong><small>{ready ? 'Ready for your next discovery.' : 'Power your research with live web data.'}</small></span>
          {ready ? <Check size={15} /> : <Settings2 size={16} />}
        </button>
        <button className="workspace-button" onClick={p.onSettings}><span className="avatar">S</span><span>Personal workspace</span><ChevronDown size={14} /></button>
        <a className="sidebar-reference" href="https://github.com/Horizon733/Agentic-Trends-research-AI" target="_blank" rel="noreferrer">Inspired by open source <ArrowUpRight size={12} /></a>
      </div>
    </aside>
  </>
}
