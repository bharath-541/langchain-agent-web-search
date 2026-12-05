import type { Connection, Focus, Mode, Recency, StreamEvent } from './types'

export async function getConnection(): Promise<Connection> {
  const response = await fetch('/api/config')
  if (!response.ok) throw new Error('Scout could not reach the backend. Start the Python server and try again.')
  return response.json()
}

export async function streamResearch(
  input: { query: string; mode: Mode; focus: Focus; recency: Recency; context: string },
  token: string, signal: AbortSignal, onEvent: (event: StreamEvent) => void,
): Promise<void> {
  const response = await fetch('/api/research', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Scout-Token': token },
    body: JSON.stringify(input), signal,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(typeof error.detail === 'string' ? error.detail : 'Unable to start research. Please check your connection and try again.')
  }
  if (!response.body) throw new Error('This browser does not support streamed responses.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const events = buffer.split('\n\n')
      buffer = events.pop() || ''
      for (const event of events) {
        const line = event.split('\n').find(item => item.startsWith('data: '))
        if (!line) continue
        const data = JSON.parse(line.slice(6)) as StreamEvent
        onEvent(data)
        if (data.type === 'result') finished = true
        if (data.type === 'error') throw new Error(data.message)
      }
      if (done) break
    }
    if (!finished) throw new Error('The connection ended before research finished. Please retry.')
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
