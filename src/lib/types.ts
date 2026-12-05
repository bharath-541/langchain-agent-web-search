export type Mode = 'quick' | 'deep'
export type Focus = 'web' | 'news' | 'academic'
export type Recency = 'any' | 'day' | 'week' | 'month' | 'year'
export type Source = { id: number; url: string; title: string; description: string; read: boolean }
export type Activity = { id: string; label: string; detail: string; stage: string; status: 'running' | 'complete' | 'error' }
export type Connection = { groq_configured: boolean; firecrawl_configured: boolean; model: string; missing: string[]; session_token: string }
export type Research = {
  id: string; query: string; answer: string; sources: Source[]; activities: Activity[];
  createdAt: string; mode: Mode; focus: Focus; recency: Recency;
  elapsed: number; model: string; saved: boolean;
}
export type StreamEvent =
  | ({ type: 'activity' } & Activity)
  | { type: 'sources'; sources: Source[] }
  | { type: 'result'; answer: string; sources: Source[]; model: string; elapsed: number }
  | { type: 'error'; message: string }
