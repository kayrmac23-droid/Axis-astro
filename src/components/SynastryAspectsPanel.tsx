'use client'
import { SynastryData, SynastryAspect, AspectType, synastryTimeUnknown } from '@/lib/synastry-calc'
import styles from './SynastryAspectsPanel.module.css'

interface Props {
  data: SynastryData
}

const ASPECT_LABELS: Record<AspectType, string> = {
  conjunction: 'Conjunction',
  sextile:     'Sextile',
  square:      'Square',
  trine:       'Trine',
  opposition:  'Opposition',
}

// The same key as the wheel: solid for the conjunction, square and opposition,
// dashed for the trine and sextile. No colour says one contact is better.
const FLOWING = new Set<AspectType>(['trine', 'sextile'])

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
    data.compositeUncertain?.find(u => u.name === name)?.signs.join(' or ') ?? sign ?? 'not fixed'

  return (
    <section className={styles.panel}>
      <div className={styles.head}>
        <h2>The contacts between you</h2>
        <p>
          {interAspects.length === 0 ? 'No major aspects within orb.' : `${interAspects.length} aspect${interAspects.length === 1 ? '' : 's'} between the two charts, grouped by kind, closest first, with the orb in degrees. They are the same in both zodiacs.`}
        </p>
        <p>
          The composite, made from the midpoints: Sun in {compSign('Sun', compSun?.sign)}, Moon in {compSign('Moon', compMoon?.sign)}
          {anglesKnown ? `, ${data.composite.ascendantSign} rising.` : '. Its Ascendant needs both birth times.'}
        </p>
      </div>

      {groups.length > 0 && (
        <div className={styles.groups}>
          {groups.map(({ type, aspects }) => (
            <table key={type}>
              <caption>
                <span className={styles.line} data-flowing={FLOWING.has(type) || undefined} aria-hidden="true" />
                {ASPECT_LABELS[type]}
              </caption>
              <thead className="ax-sr"><tr><th>First person</th><th>Second person</th><th>Orb</th></tr></thead>
              <tbody>
                {aspects.map((a, i) => (
                  <tr key={i}>
                    <td className={styles.a}>{a.planetA}</td>
                    <td className={styles.b}>{a.planetB}</td>
                    <td className={styles.orb}>{a.orb.toFixed(1)}°</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      )}
    </section>
  )
}
