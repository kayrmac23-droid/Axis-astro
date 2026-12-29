// lib/main-reading/entries.ts
//
// The writer's text split into entries. Client-safe: the Reading tab files each
// paragraph under its planet with this while the text streams, and the checks
// read the same split. The model heads an entry with a planet's name; the page
// prints its own heading from the chart, so any wording that names the planet
// will do.
import { MAIN_BODIES, mainHeading, type MainBody } from '@/lib/main-reading/bodies'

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
