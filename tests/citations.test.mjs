import assert from 'node:assert/strict'
import test from 'node:test'
import { formatAnswer } from '../src/lib/format.ts'

const sources = [{ id: 1, url: 'https://example.org/study', title: 'Study', description: '', read: true }]
test('resolves Unicode and plain citations to retrieved sources', () => {
  assert.equal(formatAnswer('Finding【1】 and detail [1].', sources), 'Finding[1](https://example.org/study) and detail [1](https://example.org/study).')
})
test('canonicalizes wrong source numbers by the actual URL', () => {
  assert.equal(formatAnswer('[8](https://example.org/study)', sources), '[1](https://example.org/study)')
})
test('does not create links for unknown sources', () => {
  assert.equal(formatAnswer('Claim【99】 [2](https://invented.org)', sources), 'Claim[source unavailable] [source unavailable]')
})
test('keeps valid citations stable and removes raw HTML breaks', () => {
  assert.equal(formatAnswer('A<br>B [1](https://example.org/study)', sources), 'A · B [1](https://example.org/study)')
})
