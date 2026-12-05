import { Check, CircleAlert, ExternalLink, Flame, Loader2, RefreshCw, X, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Connection } from '../lib/types'

export function ConnectionDialog({ connection, onClose, onRefresh, error }: {
  connection: Connection | null; onClose: () => void; onRefresh: () => Promise<void>; error: string;
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [refreshing, setRefreshing] = useState(false)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} className="connection-dialog" onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
    <div className="dialog-header"><span className="dialog-symbol"><Flame size={22} /></span><button className="icon-button" onClick={onClose} aria-label="Close connection settings"><X size={20} /></button></div>
    <h2>A connection to the open web.</h2><p>Scout uses Firecrawl to find and read sources, and Groq to make sense of them.</p>
    <div className="provider-row"><Flame size={20} /><span><strong>Firecrawl</strong><small>Web search & page reading</small></span><span className={`provider-status ${connection?.firecrawl_configured ? 'ready' : ''}`}>{connection?.firecrawl_configured ? <><Check size={13} /> Configured</> : 'Needs API key'}</span></div>
    <div className="provider-row"><Zap size={20} /><span><strong>Groq</strong><small>{connection?.model || 'Research & synthesis'}</small></span><span className={`provider-status ${connection?.groq_configured ? 'ready' : ''}`}>{connection?.groq_configured ? <><Check size={13} /> Configured</> : 'Needs API key'}</span></div>
    <div className="setup-instructions"><strong>Set up once. Explore endlessly.</strong><ol><li>Add <code>FIRECRAWL_API_KEY</code> to this project’s <code>.env</code>.</li><li>Your shared <code>GROQ_API_KEY</code> is read from <code>../.env</code>. Override it locally if needed.</li><li>Save the file and refresh the connection below.</li></ol><small>Keys stay on your server. Research history stays in this browser. “Configured” checks key presence; the first research request verifies provider access.</small></div>
    {error && <div className="inline-error"><CircleAlert size={16} />{error}</div>}
    <button className="primary-button refresh-button" onClick={async () => { setRefreshing(true); try { await onRefresh() } finally { setRefreshing(false) } }} disabled={refreshing}>{refreshing ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}Refresh connection</button>
    <a className="get-key-link" href="https://www.firecrawl.dev/app/api-keys" target="_blank" rel="noreferrer">Get a Firecrawl API key <ExternalLink size={12} /></a>
  </dialog>
}
