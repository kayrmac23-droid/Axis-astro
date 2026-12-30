// lib/main-reading/entries.ts
//
// The writer's text split into entries. Client-safe: the Reading tab files each
// paragraph under its planet with this while the text streams, and the checks
// read the same split. The model heads an entry with a planet's name; the page
// prints its own heading from the chart, so any wording that names the planet
// will do.
import { MAIN_BODIES, MAIN_BODY_NAME, mainHeading, type MainBody } from '@/lib/main-reading/bodies'

export { mainHeading }

export interface EntryText { body: MainBody; paragraphs: string[] }

const HEADING = /^[ \t]*(?:#{1,6}[ \t]+(.+?)[ \t]*#*|\*\*([^*]+)\*\*:?)[ \t]*$/

const ALIAS: Partial<Record<MainBody, RegExp>> = {
  asc:  /\b(?:rising|ascendant|lagna)\b/i,
  rahu: /\b(?:north(?:ern)? node|rahu)\b/i,
}

function bodyOf(heading: string): MainBody | null {
  // "Moon: Cancer (Tropical) …" is the Moon, whatever comes after the colon.
  const name = heading.split(':')[0]
  return MAIN_BODIES.find(b => (ALIAS[b] ?? new RegExp(`\\b${b}\\b`, 'i')).test(name)) ?? null
}

/** The entries in the order written. Prose before the first planet is dropped: the reading has no introduction. */
export function splitEntries(text: string): EntryText[] {
  const out: EntryText[] = []
  let current: EntryText | null = null
  let paragraph: string[] = []
  const close = () => {
    if (paragraph.length && current) current.paragraphs.push(paragraph.join(' ').trim())
    paragraph = []
  }
  for (const line of text.split('\n')) {
    const m = HEADING.exec(line)
    const body = m ? bodyOf(m[1] ?? m[2]) : null
    if (body) {
      close()
      current = out.find(e => e.body === body) ?? null
      if (!current) out.push(current = { body, paragraphs: [] })
    } else if (m && m[1] !== undefined || !line.trim()) {
      close()   // a heading that names no planet is a break, never prose
    } else {
      paragraph.push(line.trim())
    }
  }
  close()
  return out
}

/**
 * What the page shows when a request breaks and is made again. The second answer
 * starts from the first planet in different words, so the entries the reader
 * already has stay as they were and the new answer fills in the rest. An entry
 * that was cut off stays until its replacement has words. `begin` is called as
 * each answer starts; `add` takes that answer's text so far and gives the page's.
 */
export function acrossAttempts() {
  const finished = new Map<MainBody, string[]>()
  let half: EntryText | null = null
  let current: EntryText[] = []
  let shown = ''
  return {
    begin(): void {
      const last = current.pop()
      for (const e of current) if (!finished.has(e.body)) finished.set(e.body, e.paragraphs)
      if (last && !finished.has(last.body)) half = last
      current = []
    },
    add(text: string): string {
      if (!text.trim()) return shown
      current = splitEntries(text)
      if (finished.size === 0 && !half) return shown = text
      shown = MAIN_BODIES.flatMap(b => {
        const now = current.find(e => e.body === b && e.paragraphs.length > 0)?.paragraphs
        const paragraphs = finished.get(b) ?? now ?? (half?.body === b ? half.paragraphs : [])
        return paragraphs.length ? [`## ${MAIN_BODY_NAME[b]}\n\n${paragraphs.join('\n\n')}`] : []
      }).join('\n\n')
      return shown
    },
  }
}
