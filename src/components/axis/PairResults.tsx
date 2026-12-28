'use client'
// Two people: the reading, the contacts between the two charts, and each chart,
// in tabs. Your planets are the ones in the sky; theirs are the hollow marks.
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import ReadingErrorBoundary from '@/components/ReadingErrorBoundary'
import { capture } from '@/lib/analytics'
import { sourceFor } from '@/lib/chapters'
import { contactLine, PAIR_SECTIONS, pairFocus, pairSections } from '@/lib/pair-focus'
import type { Frame } from '@/lib/plain-place'
import { fetchPairSection, type PartHooks } from '@/lib/reading-parts'
import { buildReadoutRows } from '@/lib/readout'
import { synastryTimeUnknown, type SynastryData } from '@/lib/synastry-calc'
import ChartPane from './ChartPane'
import SkySplit from './SkySplit'
import { SourceBody } from './SourceCard'
import Tabs, { panelId, tabId } from './Tabs'
import Tail from './Tail'
import { useReadingParts } from './useReadingParts'
import styles from './axis.module.css'

const TABS = [{ key: 'pair', name: 'The two of you' }, { key: 'contacts', name: 'Contacts' }, { key: 'yours', name: 'Your chart' }, { key: 'theirs', name: 'Their chart' }] as const
type Key = typeof TABS[number]['key']

interface Props { pair: SynastryData; lines: { you: string; them: string }; onStartOver: () => void }

function PairReading({ sky, pair, lines, end }: { sky: { frame: Frame; onFrame: (f: Frame) => void }; pair: SynastryData; lines: Props['lines']; end: ReactNode }) {
  const ask = useCallback((section: string, hooks: PartHooks) => fetchPairSection({ pair, section, ...hooks }), [pair])
  const run = useReadingParts(PAIR_SECTIONS, ask)
  const unknown = synastryTimeUnknown(pair)
  return (
    <SkySplit {...sky} data={pair.personA} rows={[]} guest={pair.personB}>
      <h1>The two of you</h1>
      <p>You: {lines.you}.<br />Them: {lines.them}.</p>
      <p style={{ marginTop: 14 }}>The hollow violet marks on the wheel are their planets.</p>
      {unknown.composite && (
        <p className={styles.small} style={{ marginTop: 14 }}>
          Without {unknown.a && unknown.b ? 'either birth time' : unknown.a ? 'your birth time' : 'theirs'}, {unknown.a && unknown.b ? 'both' : unknown.a ? 'your' : 'their'} rising sign{unknown.a && unknown.b ? 's' : ''} and houses are left out.
        </p>
      )}
      <article>
        {PAIR_SECTIONS.map((s, i) => {
          if (!run.texts[i]) return null
          const f = pairFocus(s, pair.interAspects)
          return (
            <section key={s} className={i ? styles.s : `${styles.s} ${styles.first}`} data-at={f.yours.join(' ')} data-with={f.theirs.join(' ')} data-tie={f.tie.join(' ')}>
              {pairSections(run.texts[i]).map((b, n) => b.level === 2 ? <h2 key={n}>{b.text}</h2> : b.level === 3 ? <h3 key={n} className={styles.h3}>{b.text}</h3> : <p key={n} className={styles.p}>{b.text}</p>)}
            </section>
          )
        })}
        <Tail run={run} waiting={run.texts[0] ? 'Writing the next part.' : 'Reading the two charts together.'} />
        {run.done && end}
      </article>
    </SkySplit>
  )
}

function Contacts({ sky, pair }: { sky: { frame: Frame; onFrame: (f: Frame) => void }; pair: SynastryData }) {
  const known = !synastryTimeUnknown(pair).composite
  const contacts = [...pair.interAspects].sort((a, b) => a.orb - b.orb)
  const mid = (name: string) => pair.compositeUncertain?.find(u => u.name === name)?.signs.join(' or ') ?? pair.composite.planets.find(p => p.name === name)?.sign
  return (
    <SkySplit {...sky} data={pair.personA} rows={[]} guest={pair.personB}>
      <h1>{contacts.length} contact{contacts.length === 1 ? '' : 's'} between your charts</h1>
      <p>Where a planet of yours stands at a meaningful angle to one of theirs, closest first. Scroll, and the line on the wheel follows.</p>
      <ol className={styles.contacts}>
        {contacts.map((c, i) => {
          const a = c.planetA.toLowerCase(), b = c.planetB.toLowerCase()
          return <li key={i} data-at={a} data-with={b} data-tie={`${a} ${b}`}><span>{contactLine(c)}</span><span className={styles.deg}>{c.orb.toFixed(1)}°</span></li>
        })}
      </ol>
      <p className={styles.small} style={{ marginTop: 22 }}>
        The figure is how far each is from exact. Angles between planets are the same in both zodiacs.
        The chart halfway between yours and theirs has the Sun in {mid('Sun')}, the Moon in {mid('Moon')}{known ? ` and ${pair.composite.ascendantSign} rising` : ''}, by the seasons.
      </p>
    </SkySplit>
  )
}

export default function PairResults({ pair, lines, onStartOver }: Props) {
  const [tab, setTab] = useState<Key>('pair')
  const [opened, setOpened] = useState<readonly Key[]>(['pair'])
  const [frame, setFrame] = useState<Frame>('tropical')
  const rows = useMemo(() => ({ yours: buildReadoutRows(pair.personA), theirs: buildReadoutRows(pair.personB) }), [pair])
  const sky = { frame, onFrame: setFrame }

  const open = (k: Key) => {
    setTab(k)
    setOpened(o => (o.includes(k) ? o : [...o, k]))
    capture('synastry_tab', { tab: k })
    window.scrollTo(0, 0)
  }
  const chart = (k: 'yours' | 'theirs') => {
    const it = { data: k === 'yours' ? pair.personA : pair.personB, rows: rows[k] }
    return <ChartPane {...sky} {...it} whose={k === 'yours' ? 'your' : 'their'} detail={id => <SourceBody source={sourceFor(it.rows, [id], {})} {...it} />} />
  }

  return (
    <>
      <Tabs tabs={TABS} current={tab} onPick={open} label="The two of you" />
      {TABS.filter(t => opened.includes(t.key)).map(t => (
        <div key={t.key} role="tabpanel" id={panelId(t.key)} aria-labelledby={tabId(t.key)} hidden={tab !== t.key}>
          <ReadingErrorBoundary>
            {t.key === 'pair' ? (
              <PairReading sky={sky} pair={pair} lines={lines} end={(
                <div className={`${styles.alt} ${styles.end} ${styles.row}`}>
                  <button type="button" className={`${styles.btn} ${styles.sm}`} onClick={() => window.print()}>Save as PDF</button>
                  <button type="button" className={`${styles.btn} ${styles.ghost} ${styles.sm}`} onClick={onStartOver}>Read someone else</button>
                </div>
              )} />
            ) : t.key === 'contacts' ? <Contacts sky={sky} pair={pair} /> : chart(t.key)}
          </ReadingErrorBoundary>
        </div>
      ))}
    </>
  )
}
