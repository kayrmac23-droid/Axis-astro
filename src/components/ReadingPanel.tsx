'use client'
import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { DualChartData } from '@/lib/astro-calc'
import { TROPICAL_DESCRIPTORS, SIDEREAL_DESCRIPTORS, SYNTHESIS_DESCRIPTORS } from '@/lib/planet-descriptors'
import { buildReadoutRows, buildFlips, countBodies, countUnfixed, unfixedNote, type ReadoutRow } from '@/lib/readout'
import { bodiesInText, focusForBlocks } from '@/lib/sky/bodies-in-text'
import Glyph from './Glyph'
import { Position } from './ReadoutRail'
import { Contents, Failed, SectionHeading, Waiting, type SectionState } from './ReadingParts'
import styles from './ReadingPanel.module.css'
import { capture } from '@/lib/analytics'
import { detectStreamError, ReadingUnavailableError, retryDelayForStatus, quotaFailure } from '@/lib/reading-stream'
import { NATAL_SECTION_ORDER } from '@/lib/reading-order'
import { ReadingLockedError, isPaywallResponse, lockedCounts } from '@/lib/paywall'

// A reading-thread id (see reading-thread.ts): one per cast chart, so each
// section is written after the ones already read. crypto.randomUUID exists only
// in secure contexts, and the dev server is often reached over plain http on a
// LAN address, so fall back to a v4 UUID built from getRandomValues.
function newThreadId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

interface ReadingPanelProps {
  chartData: DualChartData
  // The frame toggle no longer SWAPS the prose. It opens PART 2.
  //
  // ⚠ WHY (v10.40). The prompts build one strictly linear document: every
  // Sidereal section is generated with the whole Tropical reading as prior
  // context ("WRITTEN AFTER THE TROPICAL READING"), and The Divergence with
  // BOTH ("WRITTEN AFTER BOTH READINGS" — "the reader has read the whole
  // Tropical reading and the whole Sidereal reading … do not re-describe what
  // those readings already portrayed … so The Divergence lands on what the
  // reader already holds"). `priorSectionsFor` enforces that order and
  // reading-route-thread.test.ts pins it.
  //
  // Presenting Tropical and Sidereal as mutually exclusive toggle states, with
  // The Divergence rendered underneath regardless, contradicted that: a reader
  // who never flipped the toggle reached a payoff section written to allude in
  // one phrase to ~2,900 words they had never seen, under explicit instruction
  // not to re-derive them. A frame switcher is right for the wheel and wrong
  // for a three-part document.
  //
  // So the prose is stacked in reading order — PART 1 Tropical, PART 2
  // Sidereal, PART 3 The Divergence — and PART 2 is collapsed behind a stated
  // heading rather than hidden behind a toggle, so a reader who skips it knows
  // they skipped it. Co-visibility is untouched: it is satisfied by the
  // always-rendered readout table and the persistent Δ chip, never by the prose
  // (DOCTRINE.md: CO-VISIBILITY, as amended July 2026), and "The Divergence is
  // read after and below both" is now literally what the page does.
  frame: 'tropical' | 'sidereal'
}

const SECTION_DISPLAY: Record<string, string> = {
  overview: 'The Shape', sun: 'Sun', moon: 'Moon', ascendant: 'Ascendant', mercury: 'Mercury',
  venus: 'Venus', mars: 'Mars', jupiter_saturn: 'Jupiter & Saturn',
  lagna: 'Lagna', rahu_ketu: 'Rahu & Ketu',
  agree: 'Concordance', diverge: 'Divergence', tension: 'Tension', closing: 'Living the Divergence',
}

// The Divergence's four movements, as its contents list names them.
const DIVERGENCE_MOVEMENTS: Record<string, string> = {
  agree: 'Where they agree', diverge: 'Where they part', tension: 'The central tension', closing: 'Living the Divergence',
}

// Must exceed the server's maxDuration so the server — not the client — decides
// when a section has failed. /api/reading streams a single first-pass generation
// straight through to close (the eval/repair passes were taken off the request
// path); aborting earlier kills a section mid-generation before the server can
// cache it, and the retry then re-generates from scratch — so a client cap below
// the server ceiling turns one slow section into two billed calls and a failure.
// route.ts declares maxDuration = 120, so this sits just above it. Keep the two
// in step: this was left at 65s when maxDuration went 60 → 120.
const SECTION_TIMEOUT_MS = 125_000

function getDescriptorKey(heading: string, section: string): string | null {
  const h = heading.toLowerCase()
  // Match nodes before individual planet names so "Rahu and Ketu" / "The Lunar Nodes"
  // doesn't get caught by a generic planet substring further down.
  if (h.includes('node') || h.includes('rahu') || h.includes('ketu')) {
    return section === 'tropical' ? 'Nodes' : null
  }
  if (h.includes('sun')) return 'Sun'
  if (h.includes('moon')) return 'Moon'
  if (h.includes('mercury')) return 'Mercury'
  if (h.includes('venus')) return 'Venus'
  if (h.includes('mars')) return 'Mars'
  if (h.includes('jupiter')) return 'Jupiter'
  if (h.includes('saturn')) return 'Saturn'
  if (h.includes('ascendant') || h.includes('lagna')) return section === 'sidereal' ? 'Lagna' : 'Ascendant'
  if (h.includes('uranus')) return 'Uranus'
  if (h.includes('neptune')) return 'Neptune'
  if (h.includes('pluto')) return 'Pluto'
  return null
}

// Maps a Divergence prose heading to its descriptor. The model writes the
// heading its section prompt specifies, so this must cover every heading those
// prompts have used — a miss silently drops the descriptor box with no error.
//
// ORDER IS LOAD-BEARING, most specific first. "Living the Divergence" contains
// the substring "diverge", so a diverge check placed above it swallows the
// closing heading and renders the WRONG descriptor — which is what shipped for
// as long as both headings have existed. Keep closing and tension above the
// looser divergence matches, and keep every match anchored to a distinctive
// phrase rather than a bare word.
export function getSynthesisKey(heading: string): string | null {
  const h = heading.toLowerCase()
  if (h.includes('living the') || h.includes('comparison changes')) return 'closing'
  if (h.includes('tension') || h.includes('differences relate')) return 'tension'
  // 'negotiable' stays for sections cached under the retired heading.
  if (h.includes('one sign') || h.includes('agree') || h.includes('negotiable') || h.includes('common ground') || h.includes('concordance')) return 'agree'
  if (h.includes('where they part') || h.includes('frameworks differ') || h.includes('diverge')) return 'diverge'
  return null
}

// Which readout-row id(s) a placement heading describes, so the per-section data
// block beside the prose shows exactly the bodies that prose discusses. Returns
// row ids (from buildReadoutRows). Combined sections resolve to BOTH bodies
// (Jupiter & Saturn → [jupiter, saturn]; Rahu & Ketu / nodes → [rahu, ketu]).
// Aspects and the Divergence sub-sections resolve to none — they stay prose-only.
function bodiesForHeading(content: string): string[] {
  const h = content.toLowerCase()
  const ids: string[] = []
  if (h.includes('node') || h.includes('rahu') || h.includes('ketu')) { ids.push('rahu', 'ketu') }
  if (h.includes('sun')) ids.push('sun')
  if (h.includes('moon')) ids.push('moon')
  if (h.includes('mercury')) ids.push('mercury')
  if (h.includes('venus')) ids.push('venus')
  if (h.includes('mars')) ids.push('mars')
  if (h.includes('jupiter')) ids.push('jupiter')
  if (h.includes('saturn')) ids.push('saturn')
  if (h.includes('ascendant') || h.includes('lagna') || h.includes('rising')) ids.push('asc')
  if (h.includes('uranus')) ids.push('uranus')
  if (h.includes('neptune')) ids.push('neptune')
  if (h.includes('pluto')) ids.push('pluto')
  return Array.from(new Set(ids))
}

// `anchor` is the planet-section key a block opens (from the [AXIS_SECTION:…]
// marker written ahead of each section), so the section rail can link to it.
type Block = BlockBody & { anchor?: string }
type BlockBody =
  | { type: 'note'; content: string }
  | { type: 'heading'; content: string; descriptorKey: string | null }
  | { type: 'subheading'; content: string }
  | { type: 'paragraph'; content: string }
  | { type: 'sectionFailed'; planetSection: string }
  | { type: 'sectionLoading'; planetSection: string }

function parseReading(text: string, section: string): Block[] {
  const lines = text.split('\n')
  const blocks: Block[] = []
  let buf = ''
  let pendingAnchor: string | null = null

  const push = (b: BlockBody) => {
    blocks.push(pendingAnchor ? { ...b, anchor: pendingAnchor } : b)
    pendingAnchor = null
  }

  const flush = () => {
    if (buf.trim()) {
      push({ type: 'paragraph', content: buf.trim() })
      buf = ''
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()

    const sectionMatch = trimmed.match(/^\[AXIS_SECTION:([^\]]+)\]$/)
    if (sectionMatch) {
      flush()
      pendingAnchor = sectionMatch[1]
      continue
    }

    // The length-limit notice is about the prose, not part of it: its own block.
    if (trimmed.startsWith('[This section reached its generation limit')) {
      flush()
      push({ type: 'note', content: 'This section reached its length limit and may be incomplete.' })
      continue
    }

    const failedMatch = trimmed.match(/^\[AXIS_FAILED:([^\]]+)\]$/)
    if (failedMatch) {
      flush()
      push({ type: 'sectionFailed', planetSection: failedMatch[1] })
      continue
    }

    const loadingMatch = trimmed.match(/^\[AXIS_LOADING:([^\]]+)\]$/)
    if (loadingMatch) {
      flush()
      push({ type: 'sectionLoading', planetSection: loadingMatch[1] })
      continue
    }

    if (trimmed.startsWith('### ')) {
      flush()
      push({ type: 'subheading', content: trimmed.replace('### ', '').trim() })
      continue
    }
    if (trimmed.startsWith('## ')) {
      flush()
      const content = trimmed.replace('## ', '').trim()
      const descriptorKey = section === 'synthesis'
        ? getSynthesisKey(content)
        : getDescriptorKey(content, section)
      push({ type: 'heading', content, descriptorKey })
      continue
    }
    if (trimmed.match(/^\*[^*]+\*$/) || trimmed.match(/^_[^_]+_$/)) continue
    if (!trimmed) { flush(); continue }
    buf = buf ? buf + ' ' + trimmed : trimmed
  }
  flush()
  return blocks
}

type SystemSectionKey = keyof typeof NATAL_SECTION_ORDER
const PLANET_SECTIONS: Record<SystemSectionKey, readonly string[]> = NATAL_SECTION_ORDER

// A placement = one ## heading and the prose that follows it, until the next
// heading. Blocks before the first heading (rare) form a lead group with no body.
type PlacementGroup = { blocks: Block[]; bodyIds: string[] }

function groupPlacements(blocks: Block[]): PlacementGroup[] {
  const groups: PlacementGroup[] = []
  let cur: PlacementGroup | null = null
  for (const b of blocks) {
    if (b.type === 'heading') {
      cur = { blocks: [b], bodyIds: bodiesForHeading(b.content) }
      groups.push(cur)
    } else {
      if (!cur) { cur = { blocks: [], bodyIds: [] }; groups.push(cur) }
      cur.blocks.push(b)
    }
  }
  return groups
}

// The per-section data block: one body's Tropical and Sidereal positions, side
// by side, with the sign marked where it differs (DOCTRINE.md: THE LAW — both
// frames are shown and nothing is reconciled).
function PositionPair({ row }: { row: ReadoutRow }) {
  return (
    <div className={styles.pair}>
      <p className={styles.pairName}><Glyph name={row.id} size={20} /> {row.name}{row.retro && <small> retrograde</small>}</p>
      <div><span className="t-chart">TROPICAL</span><Position row={row} frame="tropical" /></div>
      <div><span className="t-chart">SIDEREAL</span><Position row={row} frame="sidereal" className={row.flip ? styles.changed : ''} /></div>
    </div>
  )
}

// 'locked': behind the paywall (lib/paywall.ts). An ending, not a failure —
// nothing is retried and there is no error to show.
type TabStatus = 'pending' | 'loading' | 'done' | 'failed' | 'locked'
type SystemSection = 'tropical' | 'sidereal' | 'synthesis'

export default function ReadingPanel({ chartData, frame }: ReadingPanelProps) {
  const [readings, setReadings] = useState<Record<string, string>>({})
  const [tabStatus, setTabStatus] = useState<Record<string, TabStatus>>({
    tropical: 'pending',
    sidereal: 'pending',
    synthesis: 'pending',
  })
  const [tabErrors, setTabErrors] = useState<Record<string, string | null>>({
    tropical: null,
    sidereal: null,
    synthesis: null,
  })
  // Maps `${sec}:${planetSec}` → error message for inline error blocks
  const [planetSectionErrors, setPlanetSectionErrors] = useState<Record<string, string>>({})
  const [sectionStates, setSectionStates] = useState<Record<string, SectionState>>({})
  const [activePlanetSection, setActivePlanetSection] = useState<string | null>(null)
  const [streamingTab, setStreamingTab] = useState<string | null>(null)
  const [liveStatus, setLiveStatus] = useState('')
  // PART 2 (the Sidereal reading) starts collapsed: it keeps the default path
  // at roughly the Tropical reading plus The Divergence, while stating what is
  // behind it, so skipping it is a choice the reader can see themselves making.
  const [part2Open, setPart2Open] = useState(false)
  // True when the server is holding the current section back to check it before
  // serving it (X-Axis-Delivery: buffered). The header arrives the moment
  // fetch() resolves, long before the body, so the wait can be explained only
  // when there is one — by default a section streams and needs no explanation.
  const [bufferedDelivery, setBufferedDelivery] = useState(false)
  // The part in which the server refused a section as paid (X-Axis-Paywall),
  // or null. The wall is rendered at the end of that part's prose.
  const [lockedIn, setLockedIn] = useState<SystemSection | null>(null)
  const [unlockAsked, setUnlockAsked] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  // The reading thread for the chart currently on screen. Replaced whenever a new
  // chart's reading starts; retries reuse it so they are written in continuity.
  const threadIdRef = useRef<string>('')
  const readingsRef = useRef<Record<string, string>>({})
  useEffect(() => { readingsRef.current = readings }, [readings])

  // The frame toggle's job for the prose: selecting SIDEREAL opens PART 2.
  // It does NOT scroll to it — the toggle sits above the wheel, and scrolling
  // away took the reader off the band rotation the toggle exists to show.
  // Selecting TROPICAL does not close PART 2 again: collapsing something the
  // reader deliberately opened is hostile.
  useEffect(() => {
    if (frame !== 'sidereal') return
    setPart2Open(true)
  }, [frame])

  // ── Reach analytics ────────────────────────────────────────────────────────
  // How far a reader actually gets, as opposed to how far the pipeline wrote.
  // Each event carries a part number and an ordinal only — never the heading
  // text, a sign or anything else from the chart (see /privacy).
  const panelRef   = useRef<HTMLDivElement | null>(null)
  const reachedRef = useRef<Set<string>>(new Set())
  const part2Sent  = useRef(false)
  useEffect(() => {
    if (!part2Open || part2Sent.current) return
    part2Sent.current = true
    capture('reading_part2_opened', { via: frame === 'sidereal' ? 'frame_control' : 'toggle' })
  }, [part2Open, frame])

  // Re-observe when a heading appears, not on every streamed token.
  const headingCount = useMemo(
    () => Object.values(readings).reduce((n, t) => n + (t.match(/^##\s/gm)?.length ?? 0), 0),
    [readings]
  )
  useEffect(() => {
    const root = panelRef.current
    if (!root || typeof IntersectionObserver === 'undefined') return
    const parts = Array.from(root.querySelectorAll(':scope > section'))
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        const host = entry.target.closest('section')
        const part = host ? parts.indexOf(host) + 1 : 0
        const ordinal = host ? Array.from(host.querySelectorAll('h3')).indexOf(entry.target as HTMLHeadingElement) + 1 : 0
        const key = `${threadIdRef.current}:${part}:${ordinal}`
        if (!part || !ordinal || reachedRef.current.has(key)) continue
        reachedRef.current.add(key)
        capture('reading_section_reached', { part, ordinal })
      }
    }, { threshold: 0.5 })
    // A collapsed PART 2 is display:none and never intersects, so its headings
    // only count once the reader has opened it.
    root.querySelectorAll('section h3').forEach(h => observer.observe(h))
    return () => observer.disconnect()
  }, [headingCount, part2Open])

  const generateSingleReading = useCallback(async (
    sec: SystemSection,
    signal: AbortSignal
  ) => {
    setTabStatus(prev => ({ ...prev, [sec]: 'loading' }))
    setTabErrors(prev => ({ ...prev, [sec]: null }))
    setReadings(prev => ({ ...prev, [sec]: '' }))
    setStreamingTab(sec)

    const sectionsToFetch = PLANET_SECTIONS[sec]
    // Key section states by `${sec}:${planetSec}` — planetSection names collide
    // across tabs (sun/moon/… exist in both tropical and sidereal), so a bare key
    // would let one tab's progress overwrite another's. Merge (don't replace) so
    // an already-completed tab keeps its rail state as the chain advances.
    const initialStates: Record<string, SectionState> = {}
    for (const s of sectionsToFetch) initialStates[`${sec}:${s}`] = 'pending'
    setSectionStates(prev => ({ ...prev, ...initialStates }))
    setActivePlanetSection(null)
    setLiveStatus(`Starting ${sec} reading`)
    capture('reading_start', { section: sec, section_count: sectionsToFetch.length })

    let accumulatedText = ''

    try {
      for (const planetSec of sectionsToFetch) {
        if (signal.aborted) break

        setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: 'loading' }))
        setActivePlanetSection(planetSec)
        setLiveStatus(`Loading ${SECTION_DISPLAY[planetSec] ?? planetSec}`)
        // Marks where this section starts so the rail can link to it. Parsed
        // out by parseReading; never rendered.
        accumulatedText += `[AXIS_SECTION:${planetSec}]\n\n`

        let sectionText = ''
        let sectionSuccess = false
        let lastError = ''

        for (let attempt = 0; attempt < 2; attempt++) {
          if (signal.aborted) break
          if (attempt === 1) capture('reading_section_regenerate', { section: sec, planet_section: planetSec })
          try {
            const timeoutSignal = AbortSignal.timeout(SECTION_TIMEOUT_MS)
            const combinedSignal = AbortSignal.any
              ? AbortSignal.any([signal, timeoutSignal])
              : signal

            const res = await fetch('/api/reading', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                birthData: chartData.birthData,
                plutoLongitude: chartData.plutoLongitude,
                plutoSource: chartData.plutoSource,
                section: sec,
                planetSection: planetSec,
                threadId: threadIdRef.current,
              }),
              signal: combinedSignal
            })

            if (isPaywallResponse(res)) throw new ReadingLockedError()
            if (!res.ok) {
              const body = await res.json().catch(() => ({}))
              // A daily quota or the site-wide cap: no retry helps today, so
              // unwind the whole run once instead of refusing ~21 sections in turn.
              const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'), body.message)
              if (quota) {
                capture('reading_unavailable', { section: sec, planet_section: planetSec, code: quota.code })
                throw new ReadingUnavailableError(quota)
              }
              if (res.status === 429) {
                const retryAfter = res.headers.get('Retry-After')
                lastError = `Rate limit reached. ${retryAfter ? `Wait ${retryAfter}s and try again.` : 'Please wait before retrying.'}`
              } else {
                lastError = body.message || body.error || `Section failed (${res.status})`
              }
              const wait = attempt === 0 ? retryDelayForStatus(res.status, res.headers.get('Retry-After')) : null
              if (wait == null) break
              await new Promise(r => setTimeout(r, wait))
              continue
            }
            if (!res.body) { lastError = 'No response body'; break }
            setBufferedDelivery(res.headers.get('X-Axis-Delivery') === 'buffered')

            const reader  = res.body.getReader()
            const decoder = new TextDecoder()
            let chunkText = ''

            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              chunkText += decoder.decode(value, { stream: true })
              setReadings(prev => ({ ...prev, [sec]: accumulatedText + chunkText }))
            }
            chunkText += decoder.decode()
            setReadings(prev => ({ ...prev, [sec]: accumulatedText + chunkText }))

            const failure = detectStreamError(chunkText)
            if (failure) {
              // A fatal failure (billing, auth) is the account's problem, not this
              // section's — every remaining section would fail identically. Unwind
              // the whole run instead of retrying this one and then marching through
              // the rest, which turns one outage into ~42 doomed round trips.
              if (failure.fatal) {
                capture('reading_unavailable', { section: sec, planet_section: planetSec, code: failure.code })
                throw new ReadingUnavailableError(failure)
              }
              lastError = failure.message
              sectionText = ''
              if (attempt === 0) continue
              break
            }

            if (chunkText.includes('[AXIS_TRUNCATED]')) {
              chunkText = chunkText.replace('[AXIS_TRUNCATED]', '').trimEnd()
              chunkText += '\n\n[This section reached its generation limit and may be incomplete.]'
              capture('reading_truncated', { section: sec, planet_section: planetSec })
            }

            capture('reading_section_complete', { section: sec, planet_section: planetSec, attempt })
            sectionText    = chunkText
            sectionSuccess = true
            break
          } catch (fetchErr: unknown) {
            // Fatal-service unwind and user aborts both pass straight through:
            // neither is a section-level failure and neither may be retried.
            if (fetchErr instanceof ReadingUnavailableError) throw fetchErr
            if (fetchErr instanceof ReadingLockedError) {
              // The wall. Drop this section's marker so the rail does not link
              // to a heading that was never written, and end the part where
              // the free reading ends.
              accumulatedText = accumulatedText.replace(`[AXIS_SECTION:${planetSec}]\n\n`, '')
              setReadings(prev => ({ ...prev, [sec]: accumulatedText }))
              setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: 'pending' }))
              setTabStatus(prev => ({ ...prev, [sec]: accumulatedText ? 'done' : 'locked' }))
              setLockedIn(sec)
              setLiveStatus('The free reading ends here')
              capture('paywall_reached', { section: sec, planet_section: planetSec })
              throw fetchErr
            }
            if (fetchErr instanceof Error && fetchErr.name === 'AbortError' && signal.aborted) {
              throw fetchErr
            }
            if (fetchErr instanceof Error && (fetchErr.name === 'TimeoutError' || fetchErr.name === 'AbortError')) {
              lastError = `${SECTION_DISPLAY[planetSec] ?? planetSec} timed out. Please retry.`
            } else {
              lastError = fetchErr instanceof Error ? fetchErr.message : String(fetchErr)
            }
            if (attempt === 0) await new Promise(r => setTimeout(r, 1500))
          }
        }

        if (!sectionSuccess) {
          capture('reading_section_failed', { section: sec, planet_section: planetSec, error: lastError })
          setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: 'failed' }))
          setLiveStatus(`${SECTION_DISPLAY[planetSec] ?? planetSec} failed to load`)
          setPlanetSectionErrors(prev => ({ ...prev, [`${sec}:${planetSec}`]: lastError }))
          accumulatedText += `\n\n[AXIS_FAILED:${planetSec}]\n\n`
          setReadings(prev => ({ ...prev, [sec]: accumulatedText }))
          continue
        }

        setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: 'done' }))
        accumulatedText += sectionText + '\n\n'
        setReadings(prev => ({ ...prev, [sec]: accumulatedText }))
      }

      setTabStatus(prev => ({ ...prev, [sec]: 'done' }))
      setLiveStatus(`${sec} reading complete`)
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      if (err instanceof ReadingLockedError) throw err
      const msg = err instanceof Error ? err.message : 'Reading generation failed. Please try again.'
      setTabErrors(prev => ({ ...prev, [sec]: msg }))
      setTabStatus(prev => ({ ...prev, [sec]: 'failed' }))
      setLiveStatus(`${sec} reading failed`)
      // A fatal failure (billing, auth) is the account's, not this tab's: let it
      // reach the chain so the later tabs are not each sent one more doomed call.
      if (err instanceof ReadingUnavailableError) throw err
    } finally {
      setStreamingTab(prev => prev === sec ? null : prev)
      setActivePlanetSection(null)
    }
  }, [chartData])

  // Sequential generation: tropical → sidereal → synthesis. The order is what the
  // reading thread follows: Sidereal is written after all of Tropical, and The
  // Divergence after both.
  // Synchronous state resets happen in the effect body; async work is deferred
  // to setTimeout(0) so it runs outside the effect's synchronous frame.
  useEffect(() => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    threadIdRef.current = newThreadId()

    setTabStatus({ tropical: 'pending', sidereal: 'pending', synthesis: 'pending' })
    setTabErrors({ tropical: null, sidereal: null, synthesis: null })
    setPlanetSectionErrors({})
    setReadings({})
    setPart2Open(false)
    setLockedIn(null)
    setUnlockAsked(false)

    const id = setTimeout(async () => {
      const { signal } = controller
      const order: SystemSection[] = ['tropical', 'sidereal', 'synthesis']
      for (let i = 0; i < order.length && !signal.aborted; i++) {
        try {
          await generateSingleReading(order[i], signal)
        } catch (err) {
          if (err instanceof ReadingUnavailableError) {
            const rest = order.slice(i + 1)
            setTabErrors(prev => ({ ...prev, ...Object.fromEntries(rest.map(s => [s, err.message])) }))
            setTabStatus(prev => ({ ...prev, ...Object.fromEntries(rest.map(s => [s, 'failed' as TabStatus])) }))
          }
          if (err instanceof ReadingLockedError) {
            const rest = order.slice(i + 1)
            setTabStatus(prev => ({ ...prev, ...Object.fromEntries(rest.map(s => [s, 'locked' as TabStatus])) }))
          }
          break  // aborted or fatal; per-section errors are handled inside
        }
      }
    }, 0)

    return () => {
      clearTimeout(id)
      controller.abort()
    }
  }, [generateSingleReading])

  // Retry an entire tab section (does not restart the sequential chain)
  const retrySection = useCallback((sec: SystemSection) => {
    const signal = abortRef.current?.signal
    if (!signal || signal.aborted) return
    setTimeout(async () => {
      try { await generateSingleReading(sec, signal) } catch { /* handled */ }
    }, 0)
  }, [generateSingleReading])

  // Retry a single planet section inline
  const retryPlanetSection = useCallback(async (sec: string, planetSec: string) => {
    const signal = abortRef.current?.signal ?? new AbortController().signal

    // Clear the error entry and swap sentinel to loading
    setPlanetSectionErrors(prev => {
      const next = { ...prev }
      delete next[`${sec}:${planetSec}`]
      return next
    })
    setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: 'loading' }))
    setReadings(prev => {
      const text = prev[sec] || ''
      return {
        ...prev,
        [sec]: text.replace(`[AXIS_FAILED:${planetSec}]`, `[AXIS_LOADING:${planetSec}]`)
      }
    })

    let fetchedText = ''
    let success = false
    // Set when the service itself is unavailable (billing/auth), so the failure
    // copy tells the reader retrying is pointless rather than inviting another go.
    let fatalMessage = ''

    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal.aborted) break
      // Reset per attempt so a partial first-attempt stream can't corrupt the second.
      fetchedText = ''
      try {
        const timeoutSignal = AbortSignal.timeout(SECTION_TIMEOUT_MS)
        const combinedSignal = AbortSignal.any
          ? AbortSignal.any([signal, timeoutSignal])
          : signal

        const res = await fetch('/api/reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            birthData: chartData.birthData,
            plutoLongitude: chartData.plutoLongitude,
            plutoSource: chartData.plutoSource,
            section: sec,
            planetSection: planetSec,
            threadId: threadIdRef.current,
          }),
          signal: combinedSignal
        })

        if (!res.ok || !res.body) {
          if (!res.ok) {
            const quota = quotaFailure(res.status, res.headers.get('X-Axis-Quota'),
              (await res.json().catch(() => ({}))).message)
            if (quota) { fatalMessage = quota.message; break }
          }
          const wait = attempt === 0 && !res.ok ? retryDelayForStatus(res.status, res.headers.get('Retry-After')) : null
          if (wait == null) break
          await new Promise(r => setTimeout(r, wait))
          continue
        }

        const reader  = res.body.getReader()
        const decoder = new TextDecoder()

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          fetchedText += decoder.decode(value, { stream: true })
        }
        fetchedText += decoder.decode()

        const failure = detectStreamError(fetchedText)
        if (failure) {
          // A fatal failure cannot be retried away — burn no second attempt and
          // show the reader why, instead of the generic "Retry failed".
          if (failure.fatal) { fatalMessage = failure.message; break }
          if (attempt === 0) continue
          break
        }

        // Mirror the main streaming loop: convert the truncation sentinel into a
        // reader-facing note rather than splicing the raw [AXIS_TRUNCATED] marker
        // into the visible reading.
        if (fetchedText.includes('[AXIS_TRUNCATED]')) {
          fetchedText = fetchedText.replace('[AXIS_TRUNCATED]', '').trimEnd()
          fetchedText += '\n\n[This section reached its generation limit and may be incomplete.]'
          capture('reading_truncated', { section: sec, planet_section: planetSec })
        }

        success = true
        break
      } catch {
        if (attempt === 0) await new Promise(r => setTimeout(r, 1500))
      }
    }

    setSectionStates(prev => ({ ...prev, [`${sec}:${planetSec}`]: success && fetchedText ? 'done' : 'failed' }))
    if (success && fetchedText) {
      setReadings(prev => {
        const text = prev[sec] || ''
        return {
          ...prev,
          // Function replacer: fetchedText is model output and may contain `$`
          // sequences ($&, $1, $$…) that String.replace would otherwise interpret
          // as replacement patterns and corrupt the inserted prose.
          [sec]: text.replace(`[AXIS_LOADING:${planetSec}]`, () => fetchedText)
        }
      })
    } else {
      const errMsg = fatalMessage || 'Retry failed. Please try again.'
      setPlanetSectionErrors(prev => ({ ...prev, [`${sec}:${planetSec}`]: errMsg }))
      setReadings(prev => {
        const text = prev[sec] || ''
        return {
          ...prev,
          [sec]: text.replace(`[AXIS_LOADING:${planetSec}]`, `[AXIS_FAILED:${planetSec}]`)
        }
      })
    }
  }, [chartData])

  // Per-section readout data, from the SAME source as the wheel table
  // (lib/readout). Indexed by row id so each placement can pin its body's data.
  const readoutRows = useMemo(() => buildReadoutRows(chartData), [chartData])
  const rowById = useMemo(
    () => Object.fromEntries(readoutRows.map(r => [r.id, r])) as Record<string, ReadoutRow>,
    [readoutRows]
  )

  const known = useMemo(() => new Set(readoutRows.map(r => r.id)), [readoutRows])

  // Bodies that change sign between the frames — the Divergence's evidence
  // table. Derived from the same rows the placements table renders.
  const flips = buildFlips(readoutRows)
  const count = `${flips.length} of ${countBodies(readoutRows)} placements change sign between the two charts.${unfixedNote(countUnfixed(readoutRows))}`

  // The wall: where the free reading ends and what is behind it. Screen-only
  // (the print stylesheet drops it). There is no purchase path yet, so the
  // button records the ask and says so plainly.
  const locked = lockedCounts()
  const wall = (
    <div className={styles.wall}>
      <h3 className="t-section">The free reading ends here.</h3>
      <p className="t-body">There is more of you in this chart.</p>
      <ul>
        <li>{locked.tropical} more Tropical sections</li>
        <li>The whole Sidereal reading, {locked.sidereal} sections</li>
        <li>The Divergence, {locked.synthesis} sections</li>
      </ul>
      {unlockAsked
        ? <p className="t-body" role="status">The full reading is not on sale yet.</p>
        : (
          <button type="button" className={styles.unlock} onClick={() => { setUnlockAsked(true); capture('paywall_unlock_clicked') }}>
            Open the full reading
          </button>
        )}
    </div>
  )

  // One reading section's states and prose. withData pins each placement's
  // positions under its heading; the Divergence has none of its own.
  const renderSection = (section: SystemSection, withData = false) => {
    // True only while nothing has been delivered anywhere in the reading: the
    // very first section, which is the one with no earlier reading to hide its
    // generation behind.
    const isOpeningSection = Object.values(readings).every(t => !t)
    const status      = tabStatus[section]
    const error       = tabErrors[section]
    const text        = readings[section] || ''
    const isStreaming = streamingTab === section && status === 'loading'
    const blocks      = text ? parseReading(text, section) : []
    const descriptors = section === 'synthesis' ? SYNTHESIS_DESCRIPTORS : section === 'sidereal' ? SIDEREAL_DESCRIPTORS : TROPICAL_DESCRIPTORS

    const renderBlock = (block: Block, key: string | number, bodies: string) => {
      const id = block.anchor ? `axis-${section}-${block.anchor}` : undefined
      switch (block.type) {
        case 'sectionFailed': return (
          <Failed key={key} id={id} onRetry={() => retryPlanetSection(section, block.planetSection)}>
            {planetSectionErrors[`${section}:${block.planetSection}`]
              || 'This section could not be written. Check your connection and try again.'}
          </Failed>
        )
        case 'sectionLoading': return <Waiting key={key}>Writing this section again</Waiting>
        case 'note': return <p key={key} id={id} className="t-note">{block.content}</p>
        case 'subheading': return <h4 key={key} id={id} className={`t-block ${styles.subheading}`} data-bodies={bodies}>{block.content}</h4>
        case 'heading': return (
          <SectionHeading
            key={key} id={id} bodies={bodies} title={block.content}
            about={block.descriptorKey ? (descriptors as Record<string, { keywords?: string; description?: string }>)[block.descriptorKey] : null}
          />
        )
        default: return <p key={key} id={id} className={`t-reading ${styles.paragraph}`} data-bodies={bodies}>{block.content}</p>
      }
    }

    return (
      <div className={styles.prose}>
        {error && <Failed onRetry={() => retrySection(section)}>{error}</Failed>}

        {/* Parts 2 and 3 wait for minutes behind Part 1, so they say what they
            are waiting for rather than looking as if they are being written. */}
        {!error && status === 'pending' && (
          section === 'tropical'
            ? <Waiting>Getting your reading ready</Waiting>
            : <p className="t-note">Written after the {section === 'sidereal' ? 'Tropical' : 'Sidereal'} reading.</p>
        )}

        {/* Behind the wall. A still line, like a queued part. */}
        {status === 'locked' && <p className="t-note">Part of the full reading.</p>}

        {!error && status === 'loading' && !text && (
          <>
            <Waiting>
              {activePlanetSection && isStreaming ? `Writing ${SECTION_DISPLAY[activePlanetSection] ?? activePlanetSection}` : 'Writing'}
            </Waiting>
            {/* Only when the server says this section is BUFFERED for a
                pre-serve check (X-Axis-Delivery). Then nothing appears until
                the whole section is ready, and an unexplained twenty seconds
                of nothing reads as broken. Claiming a check that did not run
                would be false. Every later section is written while the reader
                is still on an earlier one, so the wait shows only here. */}
            {isOpeningSection && bufferedDelivery && (
              <p className="t-note">Each section is written in full and checked against your chart before you see it.</p>
            )}
          </>
        )}

        {withData
          ? groupPlacements(blocks).map((group, gi) => {
              const about = group.bodyIds.filter(id => known.has(id))
              // A passage that names no body stays on the last one, as in the letter.
              let held = ''
              return (
                <div key={gi} className={styles.placement}>
                  {group.blocks.map((b, bi) => {
                    // The section's own body first, then whichever other the
                    // passage names: the wheel shows the two together.
                    const named = b.type === 'paragraph' ? bodiesInText(b.content, known) : []
                    held = [...about, ...named.filter(id => !about.includes(id))].slice(0, 2).join() || held
                    const el = renderBlock(b, bi, held)
                    return bi === 0 && b.type === 'heading' && about.length > 0
                      ? [el, <div key="data" className={styles.pairs}>{about.map(id => <PositionPair key={id} row={rowById[id]} />)}</div>]
                      : el
                  })}
                </div>
              )
            })
          : (() => {
              const focus = focusForBlocks(blocks.map(b => ({ kind: b.type === 'heading' ? 'heading' as const : 'paragraph' as const, text: 'content' in b ? b.content : '' })), known)
              return blocks.map((b, i) => renderBlock(b, i, focus[i].join()))
            })()}
        {blocks.length > 0 && isStreaming && <span className={styles.cursor} aria-hidden="true" />}

        {lockedIn === section && wall}
      </div>
    )
  }

  const contents = (sec: SystemSectionKey, label: string) => (
    <Contents
      label={label}
      items={PLANET_SECTIONS[sec].map(key => ({
        href: `#axis-${sec}-${key}`,
        label: (sec === 'synthesis' ? DIVERGENCE_MOVEMENTS[key] : SECTION_DISPLAY[key]) ?? key,
        state: sectionStates[`${sec}:${key}`] ?? 'pending',
      }))}
    />
  )

  return (
    <div className={styles.panel} ref={panelRef}>
      <div role="status" aria-live="polite" aria-atomic="false" className="sr-only">{liveStatus}</div>

      {/* ── PART 1 — the Tropical reading ── */}
      <section data-part="tropical" aria-label="Part 1, the Tropical reading">
        <h2 className={`t-section ${styles.title}`}><span className={styles.zodiac}>TROPICAL</span></h2>
        <p className="t-standfirst">Your chart measured by the seasons, read with psychological astrology.</p>
        {contents('tropical', 'Sections in the Tropical reading')}
        {renderSection('tropical', true)}
      </section>

      {/* ── PART 2 — the Sidereal reading ──
          Written after the whole of Part 1, so it is read after it. Collapsed
          by default behind a heading that states what it is: a reader who
          skips it knows they skipped it. The frame control opens it. */}
      <section data-part="sidereal" aria-label="Part 2, the Sidereal reading">
        <h2 className={`t-section ${styles.title}`}><span className={styles.zodiac}>SIDEREAL</span></h2>
        <p className="t-standfirst">Your chart measured by the stars, read with Jyotish.</p>
        <button
          type="button"
          className={styles.partToggle}
          aria-expanded={part2Open}
          aria-controls="axis-part-2"
          onClick={() => setPart2Open(o => !o)}
        >
          {part2Open ? 'Close the Sidereal reading' : `Open the Sidereal reading, ${PLANET_SECTIONS.sidereal.length} sections`}
        </button>
        {/* ⚠ Rendered whether or not it is open, and collapsed with CSS rather
            than the `hidden` attribute or a conditional. Saving is
            window.print(), so anything absent from the DOM is absent from every
            saved copy — a collapsed PART 2 would have silently dropped the
            whole Sidereal reading out of the artefact people keep. The print
            stylesheet re-opens it; `display: none` still takes it out of the
            accessibility tree, which is what aria-expanded=false claims. */}
        <div id="axis-part-2" className={part2Open ? undefined : styles.partCollapsed}>
          {contents('sidereal', 'Sections in the Sidereal reading')}
          {renderSection('sidereal', true)}
        </div>
      </section>

      {/* ── PART 3 — The Divergence ──
          Frame-independent: it is read after both. The table is the evidence;
          the prose below it is the reading. */}
      <section aria-label="Part 3, The Divergence">
        <h2 className={`t-section ${styles.title}`}>The Divergence</h2>
        <p className="t-standfirst">{count}</p>
        {flips.length > 0 ? (
          <table className={styles.flips}>
            <caption className="t-label">Where they part</caption>
            <thead><tr><th><span className="sr-only">Placement</span></th><th className="t-chart">TROPICAL</th><th className="t-chart">SIDEREAL</th><th>What moves</th></tr></thead>
            <tbody>
              {flips.map(f => (
                <tr key={f.id}>
                  <th scope="row"><Glyph name={f.id} size={20} /> {f.name}</th>
                  <td>{f.tCell}</td>
                  <td className={styles.changed}>{f.sCell}</td>
                  <td>{f.signal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className={`t-note ${styles.waiting}`}>Every placement keeps its sign. Here the two charts part in degree and house instead.</p>
        )}
      </section>

      <section data-part="synthesis" className={styles.joined} aria-label="The Divergence reading">
        {contents('synthesis', 'Sections in The Divergence')}
        {renderSection('synthesis')}
      </section>
    </div>
  )
}
