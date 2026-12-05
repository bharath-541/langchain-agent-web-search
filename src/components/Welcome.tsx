import { ArrowRight, FileText, Globe2, Network, Scale, Search } from 'lucide-react'
import { Spark } from './Brand'
import type { ReactNode } from 'react'

const suggestions = [
  { title: 'Explore a topic', query: 'What is changing in AI search?', icon: Search },
  { title: 'Compare your options', query: 'Compare leading vector databases', icon: Scale },
  { title: 'Go beyond the headlines', query: 'Explore the future of clean energy', icon: FileText },
]
export function Welcome({ children, onSuggestion }: { children: ReactNode; onSuggestion: (text: string) => void }) {
  return <div className="welcome">
    <div className="welcome-heading"><Spark size={44} /><h1>A little curiosity. A lot of clarity.</h1><p>Your research partner for the open web.<br className="mobile-break" /> Ask a question, follow the sources, find what matters.</p></div>
    {children}
    <section className="suggestions" aria-labelledby="suggestions-title"><h2 id="suggestions-title">A good place to start</h2>
      <div className="suggestion-grid">{suggestions.map(({ title, query, icon: Icon }) => <button key={title} className="suggestion" onClick={() => onSuggestion(query)}><Icon size={23} strokeWidth={1.5} /><span><strong>{title}</strong><span>{query}</span></span><ArrowRight className="suggestion-arrow" size={15} /></button>)}</div>
    </section>
    <div className="workflow" aria-label="Search the web, read the sources, connect the dots">
      <div><span className="workflow-icon"><Globe2 size={22} strokeWidth={1.4} /></span><span>Search the web</span></div><span className="workflow-line"><ArrowRight size={16} /></span>
      <div><span className="workflow-icon"><FileText size={21} strokeWidth={1.4} /></span><span>Read the sources</span></div><span className="workflow-line"><ArrowRight size={16} /></span>
      <div><span className="workflow-icon"><Network size={22} strokeWidth={1.4} /></span><span>Connect the dots</span></div>
    </div>
    <p className="welcome-footer">Powered by Firecrawl & Groq. Built for your next rabbit hole.</p>
  </div>
}
