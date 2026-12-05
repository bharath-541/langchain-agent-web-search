import type { Research } from './types'
import { formatAnswer } from './format'
const KEY = 'scout.research.v1'
export function loadHistory(): Research[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(value)) return []
    return value.filter((item): item is Research => !!item && typeof item.id === 'string' &&
      typeof item.query === 'string' && typeof item.answer === 'string' &&
      Array.isArray(item.sources) && Array.isArray(item.activities)).slice(0, 40)
      .map(item => ({ ...item, answer: formatAnswer(item.answer, item.sources) }))
  } catch { return [] }
}
export function storeHistory(history: Research[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(history.slice(0, 40))); return true }
  catch { return false }
}
export function domain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}
export function relativeDate(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}
export function exportResearch(item: Research) {
  const sources = item.sources.map(s => `${s.id}. [${s.title}](${s.url})`).join('\n')
  const content = `# ${item.query}\n\n${item.answer}\n\n## Sources\n\n${sources}\n\n---\nResearched with Scout · ${item.model} · ${new Date(item.createdAt).toLocaleDateString()}\n`
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = `scout-${item.query.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}.md`
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
