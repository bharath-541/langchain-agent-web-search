import { Bookmark, Check, CheckCheck, CircleAlert, Copy, Download, ExternalLink, FileText, Globe2, Loader2, RotateCcw, Search, X } from 'lucide-react'
import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Activity, Research, Source } from '../lib/types'
import { domain, exportResearch } from '../lib/storage'
import { Spark } from './Brand'

function ActivityList({ activities }: { activities: Activity[] }) {
  return <ol className="activity-list">{activities.map(activity => <li key={activity.id} className={`activity-item ${activity.status}`}>
    <span className="activity-status">{activity.status === 'running' ? <Loader2 size={15} className="spin" /> : activity.status === 'error' ? <X size={14} /> : <Check size={14} />}</span>
    <div><strong>{activity.label}</strong><p>{activity.detail}</p></div>
  </li>)}</ol>
}
function Sources({ sources }: { sources: Source[] }) {
  return <div className="source-list">{sources.map(source => <a key={source.id} className="source-row" href={source.url} target="_blank" rel="noreferrer">
    <span className="source-number">{source.id}</span><div><span className="source-domain">{domain(source.url)}{source.read && <span><CheckCheck size={12} /> Page read</span>}</span><h3>{source.title}</h3><p>{source.description}</p></div><ExternalLink size={15} />
  </a>)}</div>
}
export function Results({ item, busy, error, seconds, onSave, onRetry, children }: {
  item: Research; busy: boolean; error: string; seconds: number; onSave: () => void; onRetry: () => void; children: React.ReactNode;
}) {
  const [tab, setTab] = useState<'answer' | 'sources' | 'activity'>('answer')
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)
  const readCount = item.sources.filter(s => s.read).length
  return <div className="research-page">
    <div className="research-heading"><div className="research-meta"><Globe2 size={14} /><span>{item.mode === 'deep' ? 'Deep research' : 'Quick research'}</span><span>·</span><span>{new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div><h1>{item.query}</h1></div>
    <div className="result-toolbar"><div className="result-tabs" role="tablist" aria-label="Research results">
      <button role="tab" aria-selected={tab === 'answer'} onClick={() => setTab('answer')} className={tab === 'answer' ? 'active' : ''}><Spark size={15} />Answer</button>
      <button role="tab" aria-selected={tab === 'sources'} onClick={() => setTab('sources')} className={tab === 'sources' ? 'active' : ''}><Globe2 size={15} />Sources<span className="tab-count">{item.sources.length}</span></button>
      <button role="tab" aria-selected={tab === 'activity'} onClick={() => setTab('activity')} className={tab === 'activity' ? 'active' : ''}><Search size={15} />Activity{busy && <span className="live-dot" />}</button>
    </div>{item.answer && <div className="result-actions">
      <button className={`icon-button ${item.saved ? 'is-saved' : ''}`} onClick={onSave} aria-label={item.saved ? 'Remove from library' : 'Save to library'} title={item.saved ? 'Saved in library' : 'Save to library'}><Bookmark size={17} fill={item.saved ? 'currentColor' : 'none'} /></button>
      <button className="icon-button" onClick={async () => { try { await navigator.clipboard.writeText(item.answer); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setCopyError(true); setTimeout(() => setCopyError(false), 3000) } }} aria-label="Copy answer" title={copyError ? 'Clipboard unavailable. Use Download instead.' : copied ? 'Copied' : 'Copy answer'}>{copied ? <Check size={17} /> : <Copy size={17} />}</button>
      <button className="icon-button" onClick={() => exportResearch(item)} aria-label="Download research" title="Download Markdown"><Download size={17} /></button>
    </div>}</div>
    <div className="result-content" role="tabpanel" aria-label={`${tab} panel`}>
      {tab === 'answer' && <>
        {busy && <div className="research-progress"><div className="progress-heading"><span><Spark size={20} className="slow-spin" />Following the trail…</span><span>{seconds}s</span></div><p>Searching the web, reading original sources, and putting the pieces together.</p><ActivityList activities={item.activities.slice(-5)} /><div className="progress-foot"><span>{item.sources.length} sources found</span><span>{readCount} pages read</span></div></div>}
        {item.answer && <><div className="answer-meta"><CheckCheck size={14} />Research complete<span>·</span>{item.sources.length} sources<span>·</span>{item.elapsed}s</div><article className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a> }}>{item.answer}</ReactMarkdown></article><div className="answer-footer"><Spark size={16} /><span>Researched with Firecrawl. Synthesized with Groq.</span></div></>}
        {!busy && !item.answer && !error && <div className="stopped-state"><FileText size={25} /><h3>Research paused here.</h3><p>Your search has been stopped. Start again when you’re ready.</p><button className="text-button" onClick={onRetry}><RotateCcw size={14} />Retry research</button></div>}
      </>}
      {tab === 'sources' && (item.sources.length ? <><p className="section-description">Follow the evidence. {readCount} of {item.sources.length} source pages read in full.</p><Sources sources={item.sources} /></> : <div className="tab-empty"><Globe2 size={25} /><p>Sources will appear as Scout searches the web.</p></div>)}
      {tab === 'activity' && <><p className="section-description">A look at the tools Scout used to research your question.</p><ActivityList activities={item.activities} /></>}
    </div>
    {error && <div className="research-error" role="alert"><CircleAlert size={20} /><div><strong>We hit a bump in the trail.</strong><p>{error}</p><button className="text-button" onClick={onRetry}><RotateCcw size={14} />Try again</button></div></div>}
    <div className="followup-area">{children}</div>
  </div>
}
