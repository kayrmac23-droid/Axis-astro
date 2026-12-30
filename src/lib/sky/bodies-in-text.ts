// lib/sky/bodies-in-text.ts
// Which bodies a passage of the reading is about, so the camera can go to them.
// Pure. It reads the words on the page and nothing else.

const NAMES: readonly (readonly [string, RegExp])[] = [
  ['asc', /\b(?:Ascendant|Lagna|[Rr]ising [Ss]ign)\b/],
  ['mc', /\bMidheaven\b/],
  ['sun', /\bSun\b/],
  ['moon', /\bMoon\b/],
  ['mercury', /\bMercury\b/],
  ['venus', /\bVenus\b/],
  ['mars', /\bMars\b/],
  ['jupiter', /\bJupiter\b/],
  ['saturn', /\bSaturn\b/],
  ['uranus', /\bUranus\b/],
  ['neptune', /\bNeptune\b/],
  ['pluto', /\bPluto\b/],
  ['rahu', /\b(?:Rahu|North [Nn]ode)\b/],
  ['ketu', /\b(?:Ketu|South [Nn]ode)\b/],
]

/** Row ids in the order the passage first names them, at most `max`. Only
 *  names in `known` count: a chart without a birth time has no Ascendant. */
export function bodiesInText(text: string, known: ReadonlySet<string>, max = 2): string[] {
  return NAMES
    .map(([id, re]) => [id, text.search(re)] as const)
    .filter(([id, i]) => i >= 0 && known.has(id))
    .sort((a, b) => a[1] - b[1])
    .slice(0, max)
    .map(([id]) => id)
}

/** The bodies each block is about. A block that names none stays on the ones
 *  before it, so the sky holds still rather than jumping back out. A heading
 *  looks ahead to the first passage under it. */
export function focusForBlocks(blocks: readonly { kind: 'heading' | 'paragraph'; text: string }[], known: ReadonlySet<string>): string[][] {
  const own = blocks.map(b => bodiesInText(b.text, known))
  let last: string[] = []
  return own.map((ids, i) => {
    let found = ids
    if (!found.length && blocks[i].kind === 'heading') {
      for (let j = i + 1; j < blocks.length && blocks[j].kind === 'paragraph' && !found.length; j++) found = own[j]
    }
    return last = found.length ? found : last
  })
}

/** The bodies a paragraph of one planet's entry is about: that planet always,
 *  and the first other one the paragraph names. */
export function focusForEntry(body: string, text: string, known: ReadonlySet<string>): string[] {
  const other = bodiesInText(text, known, known.size).find(id => id !== body)
  return other ? [body, other] : [body]
}
