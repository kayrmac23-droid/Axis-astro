'use client'
// The results page as a place about one person: You (both charts together),
// Now, the two separate accounts, and the chart. Each entry in You shows the
// two accounts side by side, then says what they do together.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DualChartData } from '@/lib/astro-calc'
import DashaTimeline from '@/components/DashaTimeline'
import FrameControl from '@/components/FrameControl'
import FrameShiftWheel from '@/components/FrameShiftWheel'
import Glyph from '@/components/Glyph'
import ReadoutRail from '@/components/ReadoutRail'
import { MAIN_BODY_NAME, type MainBody } from '@/lib/main-reading/bodies'
import { useReadingPlace, type ReadingPlace } from '@/lib/reading-focus'
import { buildReadoutRows, degreeStr, dms, SIGN_NAMES, type ReadoutRow } from '@/lib/readout'
import { focusForEntry } from '@/lib/sky/bodies-in-text'
import view from '@/components/DossierView.module.css'
import { ACCOUNTS, ENTRIES, FREE, NOW, OPENING, type PreviewEntry } from './content'
import styles from './ResultsPreview.module.css'

type Frame = 'tropical' | 'sidereal'
type Tab = 'you' | 'now' | Frame | 'chart'
const TABS: { id: Tab; label: string }[] = [
  { id: 'you', label: 'You' }, { id: 'now', label: 'Now' },
  { id: 'tropical', label: 'Tropical' }, { id: 'sidereal', label: 'Sidereal' }, { id: 'chart', label: 'Chart' },
]
const FRAMES: Frame[] = ['tropical', 'sidereal']
const NOWHERE: readonly string[] = []
const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n < 4 ? n : 0]}`

/** How the two placements compare: a changed sign, a changed house, or neither. */
function relation(r: ReadoutRow): string {
  if (r.flip) return 'Different signs'
  return r.tHouse !== r.sHouse ? 'Same sign, different house' : 'Same sign, same house'
}

function TwoAccounts({ entry, row }: { entry: PreviewEntry; row: ReadoutRow }) {
  return (
    <div className={styles.card}>
      <p className={styles.relation}>{relation(row)}</p>
      <div className={styles.halves}>
        {FRAMES.map(f => {
          const house = f === 'tropical' ? row.tHouse : row.sHouse
          return (
            <div key={f}>
              <h3 className="t-chart">{f.toUpperCase()}</h3>
              <p className={styles.sign} data-changed={row.flip && f === 'sidereal'}>{SIGN_NAMES[f === 'tropical' ? row.tSign : row.sSign]}</p>
              <p className={`t-degree ${styles.degree}`}>{degreeStr(row, f).split(' ')[0]}{house ? `, ${ordinal(house)} house` : ''}</p>
              <p className={styles.says}>{entry[f]}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function ResultsPreview({ chart }: { chart: DualChartData }) {
  const rows = useMemo(() => buildReadoutRows(chart), [chart])
  const known = useMemo(() => new Set(rows.map(r => r.id)), [rows])
  const rowOf = (b: MainBody) => rows.find(r => r.id === b)!
  const [tab, setTab] = useState<Tab>('you')
  const [open, setOpen] = useState(false)
  const [frame, setFrame] = useState<Frame>('tropical')
  const [selected, setSelected] = useState<string | null>(null)
  const [bodies, setBodies] = useState<readonly string[]>(NOWHERE)
  const words = useRef<HTMLDivElement>(null)
  const sky = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)

  useReadingPlace(words, sky, tab === 'you', useCallback((p: ReadingPlace) => setBodies(p.bodies), []))
  const following = tab === 'you' && bodies.length > 0
  const inView = following ? bodies : tab === 'chart' && selected ? [selected] : NOWHERE
  const named = inView.map(id => rows.find(r => r.id === id)).filter((r): r is ReadoutRow => !!r)
  const chosen = ENTRIES.find(e => e.body === selected)

  const show = (t: Tab) => {
    setTab(t)
    if (t === 'tropical' || t === 'sidereal') setFrame(t)
    if (t === 'now') setFrame('sidereal')
    if (t === 'you') setBodies(NOWHERE)
    const y = top.current?.getBoundingClientRect().top ?? 0
    if (y < 0) window.scrollTo({ top: window.scrollY + y, behavior: 'instant' })
  }
  // The card opens above the table, so bring it into view.
  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = card.current
    if (tab !== 'chart' || !el) return
    window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 24 })
  }, [tab, selected])
  const unlock = <button type="button" className={styles.unlock} onClick={() => setOpen(true)}>Unlock your full reading</button>

  const heading = (b: MainBody) => (
    <h2 className={`t-section ${styles.name}`} data-bodies={b}><Glyph name={b} size={34} />{MAIN_BODY_NAME[b]}</h2>
  )
  const free = open ? ENTRIES : ENTRIES.slice(0, FREE)
  const next = ENTRIES[FREE]
  const firstLine = next.together[0].split('. ')[0] + '.'

  return (
    <main>
      <p className={styles.note}>A made-up chart. Unlocking is free here.</p>
      <div className={view.results} ref={top}>
        <div className={`${view.tabs} ${styles.tabs}`} role="tablist" aria-label="Your reading and chart">
          {TABS.map(t => (
            <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="pane" onClick={() => show(t.id)}>{t.label}</button>
          ))}
        </div>

        <div className={view.read}>
          <div className={view.slot} data-band={tab !== 'chart'}>
            <div className={view.sky} ref={sky} data-following={following}>
              <FrameControl compact frame={frame} onFrameChange={setFrame} ayanamsa={dms(chart.ayanamsa)}
                notes={named.length === 1 ? { tropical: degreeStr(named[0], 'tropical'), sidereal: degreeStr(named[0], 'sidereal') } : null}
                title={named.map(r => MAIN_BODY_NAME[r.id as MainBody] ?? r.name).join(' and ')} />
              <div className={view.wheel}>
                <FrameShiftWheel data={chart} frame={frame} selected={tab === 'chart' ? selected : null}
                  onSelect={tab === 'chart' ? setSelected : undefined} view={following ? 'body' : 'whole'} focus={bodies} y={0.46} />
              </div>
            </div>
          </div>

          <div className={view.words} ref={words} id="pane" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'you' && (
              <>
                <h1 className="t-page">{OPENING}</h1>
                <p className={`t-standfirst ${styles.lead}`}>Two charts of the same birth describe you differently, and both are you. For each planet, here is what each one says, and then what they do together.</p>
                {free.map(e => (
                  <article key={e.body} className={styles.entry}>
                    {heading(e.body)}
                    <TwoAccounts entry={e} row={rowOf(e.body)} />
                    <h3 className={`t-block ${styles.together}`}>Together</h3>
                    {e.together.map(p => <p key={p} className="t-reading" data-bodies={focusForEntry(e.body, p, known).join()}>{p}</p>)}
                  </article>
                ))}
                {!open && (
                  <>
                    <article className={styles.entry}>
                      {heading(next.body)}
                      <TwoAccounts entry={next} row={rowOf(next.body)} />
                      <h3 className={`t-block ${styles.together}`}>Together</h3>
                      <p className="t-reading" data-bodies={next.body}>{firstLine}</p>
                    </article>
                    <section className={styles.wall}>
                      <h2 className="t-section">There’s more of you</h2>
                      <ul>
                        <li><b>The rest of You</b><span>{ENTRIES.slice(FREE).map(e => MAIN_BODY_NAME[e.body]).join(', ')}</span></li>
                        <li><b>Tropical</b><span>{ACCOUNTS.tropical.line}</span></li>
                        <li><b>Sidereal</b><span>{ACCOUNTS.sidereal.line}</span></li>
                      </ul>
                      {unlock}
                      <p className="t-note">One payment for all three. The price isn’t set yet.</p>
                    </section>
                  </>
                )}
              </>
            )}

            {tab === 'now' && (
              <>
                <h1 className="t-page">The chapter you’re in</h1>
                <div className={styles.prose}>{NOW.map(p => <p key={p} className="t-reading">{p}</p>)}</div>
                <DashaTimeline chartData={chart} />
              </>
            )}

            {(tab === 'tropical' || tab === 'sidereal') && (
              <>
                <h1 className="t-page">{ACCOUNTS[tab].line}</h1>
                <p className={`t-standfirst ${styles.lead}`}>{ACCOUNTS[tab].about}</p>
                {open ? ACCOUNTS[tab].themes.map(t => (
                  <section key={t.title} className={styles.entry}>
                    <h2 className="t-chapter">{t.title}</h2>
                    <div className={styles.prose}>{t.text.map(p => <p key={p} className="t-reading">{p}</p>)}</div>
                  </section>
                )) : (
                  <section className={styles.wall}>
                    <h2 className="t-chapter">In this account</h2>
                    <ul>{ACCOUNTS[tab].themes.map(t => <li key={t.title}><b>{t.title}</b></li>)}</ul>
                    {unlock}
                    <p className="t-note">The same payment opens the rest of You and both accounts.</p>
                  </section>
                )}
              </>
            )}

            {tab === 'chart' && (
              <>
                <h1 className="t-page">Your two charts</h1>
                <p className={`t-standfirst ${styles.lead}`}>Choose one to see what each chart says about it.</p>
                {chosen && (
                  <section ref={card} className={styles.chosen} aria-live="polite">
                    <h2 className="t-chapter">{MAIN_BODY_NAME[chosen.body]}</h2>
                    <TwoAccounts entry={chosen} row={rowOf(chosen.body)} />
                  </section>
                )}
                <ReadoutRail rows={rows} frame={frame} ayanamsa={chart.ayanamsa} selected={selected} onSelect={setSelected} polarAscendant={chart.polarAscendant} ascendantMargin={chart.ascendantMargin} />
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
