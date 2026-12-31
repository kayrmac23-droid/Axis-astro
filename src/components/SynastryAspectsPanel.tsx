'use client'
import Glyph from './Glyph'
import { SynastryData, SynastryAspect, AspectType, synastryTimeUnknown } from '@/lib/synastry-calc'
import styles from './SynastryAspectsPanel.module.css'

interface Props {
  data: SynastryData
}

// The five aspects, with how each reads in a few plain words.
const ASPECTS: Record<AspectType, { label: string; note: string }> = {
  conjunction: { label: 'Conjunction', note: 'together, read by the two bodies' },
  sextile:     { label: 'Sextile', note: 'easy' },
  trine:       { label: 'Trine', note: 'easy' },
  square:      { label: 'Square', note: 'tense' },
  opposition:  { label: 'Opposition', note: 'tense' },
}

// Group and sort: conjunctions first (by orb), then trines, sextiles, squares, oppositions
const ASPECT_ORDER: AspectType[] = ['conjunction', 'trine', 'sextile', 'square', 'opposition']

function groupAspects(aspects: SynastryAspect[]): Array<{ type: AspectType; aspects: SynastryAspect[] }> {
  const groups: Partial<Record<AspectType, SynastryAspect[]>> = {}
  for (const a of aspects) {
    if (!groups[a.aspect]) groups[a.aspect] = []
    groups[a.aspect]!.push(a)
  }
  return ASPECT_ORDER
    .filter(t => groups[t]?.length)
    .map(t => ({ type: t, aspects: groups[t]!.sort((a, b) => a.orb - b.orb) }))
}

export default function SynastryAspectsPanel({ data }: Props) {
  const { interAspects } = data
  const groups = groupAspects(interAspects)

  const compSun = data.composite.planets.find(p => p.name === 'Sun')
  const compMoon = data.composite.planets.find(p => p.name === 'Moon')
  // The composite Ascendant is a midpoint of a noon placeholder when either
  // birth time is unknown — the reading withholds it, so the panel does too.
  const anglesKnown = !synastryTimeUnknown(data).composite
  // A composite body built from a sign the birth day does not fix has no single sign either.
  const compSign = (name: string, sign?: string) =>
    data.compositeUncertain?.find(u => u.name === name)?.signs.join(' or ') ?? sign ?? '—'

  return (
    <section className={styles.panel}>
      <h2 className="t-chapter">Aspects between you</h2>
      <p className={`t-note ${styles.count}`}>
        {interAspects.length} in all, closest first. The first name is Person A&rsquo;s, the second Person B&rsquo;s.
      </p>

      {groups.length === 0 && <p className="t-body">No major aspects within orb.</p>}

      <div className={styles.groups}>
        {groups.map(({ type, aspects }) => (
          <div key={type}>
            <h3 className="t-label">{ASPECTS[type].label} <span>{ASPECTS[type].note}</span></h3>
            <ul>
              {aspects.map((a, i) => (
                <li key={i}>
                  <span><Glyph name={a.planetA.toLowerCase()} size={19} /> {a.planetA}</span>
                  <span className={styles.other}><Glyph name={a.planetB.toLowerCase()} size={19} /> {a.planetB}</span>
                  <span className="t-degree">{a.orb.toFixed(1)}°</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <h2 className={`t-chapter ${styles.next}`}>The chart you make together</h2>
      <dl className={styles.composite}>
        <div><dt><Glyph name="sun" size={20} /> Sun</dt><dd>{compSign('Sun', compSun?.sign)}</dd></div>
        <div><dt><Glyph name="moon" size={20} /> Moon</dt><dd>{compSign('Moon', compMoon?.sign)}</dd></div>
        <div><dt><Glyph name="asc" size={20} /> Ascendant</dt><dd>{anglesKnown ? data.composite.ascendantSign : 'needs both birth times'}</dd></div>
      </dl>
    </section>
  )
}
