// lib/together/format.ts
//
// The plain text a combined reading travels in, from the writer to the page:
//
//   LINE: the one line the reading opens on          (first part only)
//   opening paragraphs                               (first part only)
//   ## sun: a heading
//   TROPICAL: one sentence
//   SIDEREAL: one sentence
//   paragraphs
//   KEEP: the line to keep       or, in the last chapter, QUESTION: …
//
// parseTogether reads it whole or while it streams. A line the claim gate cut
// is simply missing, so nothing here is required but the words.
import type { Chapter } from '@/lib/chapters'
import { bodyName, READ_BODIES } from '@/lib/plain-place'

const LABEL = /^(LINE|TROPICAL|SIDEREAL|KEEP|QUESTION):[ \t]*(.*)$/
const HEAD  = /^#{1,6}[ \t]+(?:([a-z]+(?:-[a-z]+)*):[ \t]*)?(.*)$/
/** What stands in front of the words on a line: held out of the claim gate. */
export const TOGETHER_PREFIX = /^(?:#{1,6}[ \t]+(?:[a-z]+(?:-[a-z]+)*:[ \t]*)?|(?:LINE|TROPICAL|SIDEREAL|KEEP|QUESTION):[ \t]*)/
// A last line that could still turn into a heading or a label.
const UNFINISHED = /^(?:#[^\n]*|[A-Z]{1,8}:?)$/

export interface TogetherText { line: string; opening: string[]; chapters: Chapter[] }

export function parseTogether(text: string, o: { open?: boolean } = {}): TogetherText {
  const out: TogetherText = { line: '', opening: [], chapters: [] }
  const lines = text.split('\n')
  if (o.open && UNFINISHED.test(lines[lines.length - 1].trim())) lines.pop()
  for (const raw of lines) {
    const s = raw.trim()
    if (!s) continue
    const head = HEAD.exec(s)
    if (head) {
      const bodies = (head[1] ?? '').split('-').filter(b => (READ_BODIES as readonly string[]).includes(b))
      out.chapters.push({ bodies, heading: head[2].trim() || bodies.map(bodyName).join(' and ') || 'The two together', tropical: '', sidereal: '', paragraphs: [] })
      continue
    }
    const c = out.chapters[out.chapters.length - 1]
    const [, name, words] = LABEL.exec(s) ?? []
    if (name === 'LINE') out.line = words
    else if (name && c) { if (words) c[name.toLowerCase() as 'tropical' | 'sidereal' | 'keep' | 'question'] = words }
    else (c ? c.paragraphs : out.opening).push(name ? words : s)
  }
  return out
}

export function formatChapter(key: string, c: Chapter): string {
  return [
    `## ${key}: ${c.heading}`, `TROPICAL: ${c.tropical}\nSIDEREAL: ${c.sidereal}`, ...c.paragraphs,
    ...(c.keep ? [`KEEP: ${c.keep}`] : []), ...(c.question ? [`QUESTION: ${c.question}`] : []),
  ].join('\n\n')
}
