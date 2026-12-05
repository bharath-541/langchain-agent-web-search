import type { Source } from './types'

/** Resolve model citation markers against actual sources, never guessed URLs. */
export function formatAnswer(answer: string, sources: Source[]): string {
  const link = (id: string) => {
    const source = sources.find(item => item.id === Number(id))
    return source ? `[${source.id}](${source.url})` : '[source unavailable]'
  }
  return answer
    .replace(/\[(\d+)\]\((https?:\/\/[^\s)]+)\)/g, (_match, _id: string, url: string) => {
      const source = sources.find(item => item.url.replace(/\/$/, '') === url.replace(/\/$/, ''))
      return source ? link(String(source.id)) : '[source unavailable]'
    })
    .replace(/【(\d+)(?:†[^】]*)?】/g, (_match, id: string) => link(id))
    .replace(/\[(\d+)\](?!\()/g, (_match, id: string) => link(id))
    .replace(/<br\s*\/?>/gi, ' · ')
}
