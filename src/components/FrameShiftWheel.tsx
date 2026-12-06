'use client'
/* ============================================================
   FrameShiftWheel — the AXIS reading wheel.

   Ported from public/wheel.html (ratified frame-shift prototype),
   wired to the real engine output (DualChartData). One sky; the
   zodiac band rotates by the live Lahiri ayanamsa between the
   Tropical and Sidereal frames — the rotation IS the divergence.

   • Frame is CONTROLLED by the parent (`frame`), as is selection
     (`selected` + `onSelect`) — the dossier owns both so the frame
     control, the readout rail and the reading panel stay in step.
   • The aspect web is drawn once from the (frame-invariant) real
     positions and does not rotate.
   • The Δ offset callout arc + the two 0°♈︎ fiducials are always
     drawn, so the offset stays legible even in the static state
     (and under prefers-reduced-motion, where the swap is instant).
   • This component owns the instrument only: the SVG stage and its
     legend. The dossier header, frame control and READOUT rail are
     separate components (DossierHeader / FrameControl / ReadoutRail),
     composed by the page — the layout the design calls for.
   • Treatments (graticule / plate / stellar) live behind a prop,
     default "stellar"; the prototype's picker is removed.

   Every astrological glyph carries VS-15 (U+FE0E); no emoji.
   ============================================================ */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { DualChartData } from '@/lib/astro-calc'
import {
  ZODIAC_GLYPHS as SG, PLANET_GLYPH, PLANET_ORDER, norm, dms, signRanges, rangeStr,
} from '@/lib/readout'
import { spreadLongitudes } from '@/lib/wheel-layout'
import styles from './FrameShiftWheel.module.css'

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
const NAKS = ['ASHWINI', 'BHARANI', 'KRITTIKA', 'ROHINI', 'MRIGASHIRA', 'ARDRA', 'PUNARVASU', 'PUSHYA', 'ASHLESHA', 'MAGHA', 'P.PHALGUNI', 'U.PHALGUNI', 'HASTA', 'CHITRA', 'SWATI', 'VISHAKHA', 'ANURADHA', 'JYESHTHA', 'MULA', 'P.ASHADHA', 'U.ASHADHA', 'SHRAVANA', 'DHANISHTA', 'SHATABHISHA', 'P.BHADRAPADA', 'U.BHADRAPADA', 'REVATI']
const SIGN_NAMES = ['ARIES', 'TAURUS', 'GEMINI', 'CANCER', 'LEO', 'VIRGO', 'LIBRA', 'SCORPIO', 'SAGITTARIUS', 'CAPRICORN', 'AQUARIUS', 'PISCES']

// Major aspects, frame-invariant (both systems shift by the same ayanamsa).
// The SAME set and orbs the interpretation engine reads (interpretation-engine.ts
// ASPECT_DEFS, and its 5° orb for an angle), so the web on the wheel is the web
// the reading discusses. It used to omit conjunctions and run tighter orbs.
type AspectKind = 'hard' | 'soft' | 'conj'
const ASPECT_DEFS: [number, number, AspectKind][] = [
  [0, 8, 'conj'], [180, 8, 'hard'], [120, 8, 'soft'], [90, 8, 'hard'], [60, 6, 'soft'],
]
const ANGLE_ORB = 5
// Least angle between two drawn glyphs: at the degree-label radius this is
// just over the width of the widest label ("29°59′ ♑").
const GLYPH_MIN_SEP_DEG = 11
const ANGLE_IDS = new Set(['asc', 'mc'])
function computeAspects(lonOf: Record<string, number>): [string, string, AspectKind][] {
  const ids = Object.keys(lonOf)
  const out: [string, string, AspectKind][] = []
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const angular = ANGLE_IDS.has(ids[i]) || ANGLE_IDS.has(ids[j])
      if (ANGLE_IDS.has(ids[i]) && ANGLE_IDS.has(ids[j])) continue
      let d = Math.abs(norm(lonOf[ids[i]] - lonOf[ids[j]]))
      if (d > 180) d = 360 - d
      for (const [ang, orb, kind] of ASPECT_DEFS) {
        if (Math.abs(d - ang) <= (angular ? Math.min(orb, ANGLE_ORB) : orb)) { out.push([ids[i], ids[j], kind]); break }
      }
    }
  }
  return out
}
// Wheel paint is tokens, so the paper edition's remap reaches it (globals.css,
// @media print). Each value equals the literal it replaced: ink(a) is --text at
// alpha a, exactly rgba(234,232,248,a) on screen. mk() writes fill and stroke as
// inline CSS rather than as presentation attributes, because var() inside an SVG
// presentation attribute is not reliable across engines.
const INK = 'var(--text)'
const COPPER = 'var(--copper-light)'
const LIVE = 'var(--cyan)'
const ink = (a: number | string) => `color-mix(in srgb, var(--text) ${+(Number(a) * 100).toFixed(1)}%, transparent)`
const aspectStroke = (kind: AspectKind) => ink(kind === 'soft' ? .26 : .40)

const TREATMENT_LETTER: Record<string, 'A' | 'B' | 'C'> = { graticule: 'A', plate: 'B', stellar: 'C' }

interface FrameShiftWheelProps {
  data: DualChartData
  frame: 'tropical' | 'sidereal'
  /** Selected body id (readout row id), controlled by the page. */
  selected?: string | null
  /** Toggle selection. Called with the clicked id; null clears. */
  onSelect?: (id: string | null) => void
  /** Element that receives the live Δ value (dms only, no prefix) during the
   *  rotation, so the frame control's pill counts up with the animation. */
  deltaRef?: RefObject<HTMLSpanElement>
  treatment?: 'graticule' | 'plate' | 'stellar'
}

export default function FrameShiftWheel({
  data, frame, selected = null, onSelect, deltaRef, treatment = 'stellar',
}: FrameShiftWheelProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const builtRef = useRef(false)
  const aRef = useRef(0)
  const apiRef = useRef<{ setA: (a: number) => void; AY: number } | null>(null)
  const aspectElsRef = useRef<Record<string, SVGElement[]>>({})
  const aspectKindRef = useRef<Map<SVGElement, AspectKind>>(new Map())
  const selRingsRef = useRef<Record<string, SVGElement>>({})
  const glyphElsRef = useRef<Record<string, SVGElement>>({})
  const pointerElsRef = useRef<Record<string, SVGElement>>({})
  const selectedIdRef = useRef<string | null>(selected)
  const onSelectRef = useRef<(id: string) => void>(() => {})
  // Below the stacking breakpoint the inline wheel drops its smallest labels
  // (see the module CSS) because they render at ~3px. Expanded (offered at
  // every width), the SAME DOM node is restyled into a pannable full-screen
  // stage at natural size, so every label comes back — one build, one wheel,
  // no second instance to keep in step with selection or the rotation.
  const [expanded, setExpanded] = useState(false)

  const { tropical, sidereal, ayanamsa } = data

  // ── build the wheel once (imperative, mirrors the prototype) ──
  useEffect(() => {
    if (builtRef.current || !svgRef.current) return
    builtRef.current = true

    const SVGNS = 'http://www.w3.org/2000/svg'
    const CX = 450, CY = 450, D2R = Math.PI / 180
    const LREF = tropical.ascendant
    const AY = ayanamsa
    const variant = TREATMENT_LETTER[treatment] ?? 'C'

    const alpha = (lon: number) => norm(180 - (lon - LREF))
    const pt = (lon: number, r: number): [number, number] => {
      const a = alpha(lon) * D2R
      return [CX + r * Math.cos(a), CY + r * Math.sin(a)]
    }
    const mk = (tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement => {
      const el = document.createElementNS(SVGNS, tag) as SVGElement
      for (const k in attrs) {
        if (k === 'fill' || k === 'stroke') el.style.setProperty(k, String(attrs[k]))
        else el.setAttribute(k, String(attrs[k]))
      }
      if (parent) parent.appendChild(el)
      return el
    }
    const arcPath = (l0: number, l1: number, r: number) => {
      const [x0, y0] = pt(l0, r), [x1, y1] = pt(l1, r)
      const span = norm(l1 - l0)
      return 'M ' + x0 + ' ' + y0 + ' A ' + r + ' ' + r + ' 0 ' + (span > 180 ? 1 : 0) + ' 0 ' + x1 + ' ' + y1
    }
    const annulusSeg = (l0: number, l1: number, r0: number, r1: number) => {
      const [ax, ay] = pt(l0, r1), [bx, by] = pt(l1, r1), [cx2, cy2] = pt(l1, r0), [dx, dy] = pt(l0, r0)
      const span = norm(l1 - l0), la = span > 180 ? 1 : 0
      return 'M ' + ax + ' ' + ay + ' A ' + r1 + ' ' + r1 + ' 0 ' + la + ' 0 ' + bx + ' ' + by + ' L ' + cx2 + ' ' + cy2 + ' A ' + r0 + ' ' + r0 + ' 0 ' + la + ' 1 ' + dx + ' ' + dy + ' Z'
    }
    const straightLabel = (parent: Element, L: number, r: number, txt: string, fs: string, ls: string, fill: string, op: string) => {
      const eff = ((alpha(L) + 90) % 360 + 360) % 360
      const [x, y] = pt(L, r)
      let rot = alpha(L) + 90
      if (eff > 90 && eff < 270) rot += 180
      const t = mk('text', {
        x, y, 'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': fs, 'letter-spacing': ls, fill, opacity: op,
        transform: 'rotate(' + rot + ' ' + x + ' ' + y + ')',
      }, parent)
      t.textContent = txt
    }

    // ── data arrays from the engine ──
    const tMap = Object.fromEntries(tropical.planets.map(p => [p.name, p]))
    // `lon` is where the body is; `at` is where its glyph and degree label are
    // drawn. Close neighbours are fanned apart along the ring (wheel-layout.ts)
    // and the pointer line runs from the true longitude on the band to the
    // glyph. Stepping clustered bodies inward instead put one body's degree
    // label on the next body's glyph, and ran out of steps at four bodies.
    interface Body { id: string; n: string; g: string; lon: number; at: number; r: number }
    const bodyList: Body[] = PLANET_ORDER
      .filter(name => tMap[name])
      .map(name => ({ id: name.toLowerCase(), n: name.toUpperCase(), g: PLANET_GLYPH[name] ?? '', lon: tMap[name].longitude, at: tMap[name].longitude, r: 262 }))
    spreadLongitudes(bodyList.map(b => b.lon), GLYPH_MIN_SEP_DEG).forEach((at, i) => { bodyList[i].at = at })
    const ANGLES = [
      { id: 'asc', n: 'ASC', lon: tropical.ascendant },
      { id: 'mc', n: 'MC', lon: tropical.midheaven },
      { id: 'dsc', n: 'DSC', lon: norm(tropical.ascendant + 180) },
      { id: 'ic', n: 'IC', lon: norm(tropical.midheaven + 180) },
    ]
    const timeKnown = data.birthData.birthTimeUnknown !== true
    const lonOf: Record<string, number> = {}
    // Ketu is left out of the web, as in the engine: it is always exactly
    // opposite Rahu, so including both drew a permanent Rahu–Ketu "opposition"
    // and doubled every nodal contact. Its glyph is still drawn.
    bodyList.forEach(b => { if (b.id !== 'ketu') lonOf[b.id] = b.lon })
    // The angles join the web only when they are real: with no birth time they
    // are a noon placeholder.
    if (timeKnown) {
      lonOf['asc'] = tropical.ascendant
      lonOf['mc'] = tropical.midheaven
    }
    const ASPECTS = computeAspects(lonOf)
    const TROP_ASC_SIGN = Math.floor(norm(tropical.ascendant) / 30)
    const SID_ASC_SIGN = Math.floor(norm(sidereal.ascendant) / 30)

    // ── scaffold ──
    const svg = svgRef.current
    const gRoot = mk('g', {}, svg)
    const gStatic = mk('g', {}, gRoot)
    const gBand = mk('g', {}, gRoot)
    const gNak = mk('g', {}, gRoot)
    const gGhost = mk('g', {}, gRoot)
    const gNums = mk('g', {}, gRoot)
    const gSky = mk('g', {}, gRoot)
    const gFid = mk('g', { class: styles.fiducials }, gRoot)
    const gFx = mk('g', {}, gRoot)

    // static rings
    ;([[408, .20], [396, .20], [336, .18], [218, .12]] as [number, number][]).forEach(([r, o]) =>
      mk('circle', { cx: CX, cy: CY, r, fill: 'none', stroke: ink(o), 'stroke-width': 1 }, gStatic))
    const gRims = mk('g', {}, gStatic)
    ;([[414, .10], [302, .08]] as [number, number][]).forEach(([r, o]) =>
      mk('circle', { cx: CX, cy: CY, r, fill: 'none', stroke: ink(o), 'stroke-width': 1 }, gRims))
    const gStarsIn = mk('g', {}, gStatic)
    { // seeded inner starfield (stellar)
      let s = 1994
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
      for (let i = 0; i < 44; i++) {
        const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 200
        mk('circle', { cx: (CX + rr * Math.cos(a)).toFixed(2), cy: (CY + rr * Math.sin(a)).toFixed(2), r: (.5 + rnd() * 1.1).toFixed(2), fill: ink((0.12 + rnd() * 0.20).toFixed(3)) }, gStarsIn)
      }
    }

    // moving band
    const glyphEls: { el: SVGElement; x: number; y: number }[] = []
    for (let i = 0; i < 12; i++) {
      if (i % 2 === 0) mk('path', { d: annulusSeg(i * 30, (i + 1) * 30, 336, 396), fill: 'rgba(110,140,255,.045)', class: styles.bandTint }, gBand)
    }
    for (let d = 0; d < 360; d++) {
      if (d % 30 === 0) continue
      const len = d % 10 === 0 ? 12 : (d % 5 === 0 ? 8.5 : 5), op = d % 10 === 0 ? .60 : (d % 5 === 0 ? .42 : .24)
      const [x0, y0] = pt(d, 396), [x1, y1] = pt(d, 396 + len)
      mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(op), 'stroke-width': 1 }, gBand)
    }
    for (let i = 0; i < 12; i++) {
      const [x0, y0] = pt(i * 30, 336), [x1, y1] = pt(i * 30, 408)
      mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(.55), 'stroke-width': 1 }, gBand)
      const [gx, gy] = pt(i * 30 + 15, 367)
      const t = mk('text', { x: gx, y: gy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 21, fill: COPPER, class: styles.signGlyph }, gBand)
      t.textContent = SG[i]
      glyphEls.push({ el: t, x: gx, y: gy })
    }
    const gNames = mk('g', { class: styles.signNames }, gBand)
    ;(gNames as SVGElement).style.transition = 'opacity .28s'
    const rebuildNames = () => {
      while (gNames.firstChild) gNames.removeChild(gNames.firstChild)
      for (let i = 0; i < 12; i++) straightLabel(gNames, i * 30 + 15, 347, SIGN_NAMES[i], '10', '2.2', COPPER, '.72')
    }

    // fixed star (nakshatra) ring — stellar
    for (let n = 0; n < 27; n++) {
      const L = n * (360 / 27) + AY
      const [x0, y0] = pt(L, 313), [x1, y1] = pt(L, 335)
      mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(.24), 'stroke-width': 1 }, gNak)
    }
    mk('circle', { cx: CX, cy: CY, r: 312, fill: 'none', stroke: ink(.10), 'stroke-width': 1 }, gNak)
    const gNakLabels = mk('g', { class: styles.nakLabels }, gNak)
    for (let n = 0; n < 27; n++) {
      const Lc = n * (360 / 27) + 360 / 27 / 2 + AY
      straightLabel(gNakLabels, Lc, 321, NAKS[n], '8', '.7', ink(.55), '1')
    }

    // ghost anchors — both rulers (plate)
    for (let i = 0; i < 12; i++) {
      ;[0, AY].forEach(off => {
        const [x0, y0] = pt(i * 30 + off, 397), [x1, y1] = pt(i * 30 + off, 407)
        mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(.12), 'stroke-width': 1, 'stroke-dasharray': '2 3' }, gGhost)
      })
    }

    // whole-sign house numerals (crossfade, plate)
    const NUMOP = .38
    const gNumT = mk('g', { opacity: NUMOP }, gNums), gNumS = mk('g', { opacity: 0 }, gNums)
    for (let h = 0; timeKnown && h < 12; h++) {
      const sT = (TROP_ASC_SIGN + h) % 12, sS = (SID_ASC_SIGN + h) % 12
      const [tx, ty] = pt(sT * 30 + 15, 296)
      const tT = mk('text', { x: tx, y: ty, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 10, fill: INK, class: styles.houseNum }, gNumT); tT.textContent = ROMAN[h]
      const [sx, sy] = pt(sS * 30 + 15 + AY, 296)
      const tS = mk('text', { x: sx, y: sy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 10, fill: INK, class: styles.houseNum }, gNumS); tS.textContent = ROMAN[h]
    }

    // axes — not drawn for an unknown birth time: the angles are a noon
    // placeholder, and drawing them states them as fact (the header says so).
    if (timeKnown) ANGLES.slice(0, 2).forEach(ax => {
      const [x0, y0] = pt(ax.lon, 410), [x1, y1] = pt(ax.lon + 180, 410)
      mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(.20), 'stroke-width': 1 }, gSky)
    })
    if (timeKnown) ([[-1.4, 0], [0, 1.4]] as [number, number][]).forEach(p => {
      const [x0, y0] = pt(tropical.ascendant + p[0], 402), [x1, y1] = pt(tropical.ascendant + p[1], 416)
      mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ink(.5), 'stroke-width': 1 }, gSky)
    })

    // aspect web (drawn once — frame-invariant)
    const aspectEls: Record<string, SVGElement[]> = {}
    ASPECTS.forEach(([a, b, kind]) => {
      const [x0, y0] = pt(lonOf[a], 218), [x1, y1] = pt(lonOf[b], 218)
      const l = mk('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: aspectStroke(kind), 'stroke-width': 1, 'stroke-dasharray': kind === 'soft' ? '3 4' : 'none' }, gSky)
      aspectKindRef.current.set(l, kind)
      ;(aspectEls[a] = aspectEls[a] || []).push(l)
      ;(aspectEls[b] = aspectEls[b] || []).push(l)
    })
    aspectElsRef.current = aspectEls
    Object.keys(lonOf).forEach(id => {
      const [x, y] = pt(lonOf[id], 218)
      mk('circle', { cx: x, cy: y, r: 2, fill: ink(.65) }, gSky)
    })
    mk('line', { x1: CX - 7, y1: CY, x2: CX + 7, y2: CY, stroke: ink(.35), 'stroke-width': 1 }, gSky)
    mk('line', { x1: CX, y1: CY - 7, x2: CX, y2: CY + 7, stroke: ink(.35), 'stroke-width': 1 }, gSky)

    // planets
    // With no birth time, a body that changes sign during the birth day is
    // labelled with both signs and no degree; the glyph stays at the noon
    // position, which is all the chart has.
    interface Sweep { id: string; lon: number; px: number; py: number; glyphEl: SVGElement | null; degEl: SVGElement; lastS: number; range?: { tropical?: [number, number]; sidereal?: [number, number] } }
    const RANGES = signRanges(data)
    const SWEEP: Sweep[] = []
    bodyList.forEach(b => {
      const [px, py] = pt(b.at, b.r)
      const [hx0, hy0] = pt(b.lon, 336), [hx1, hy1] = pt(b.at, b.r + 18)
      const pointer = mk('line', { x1: hx0, y1: hy0, x2: hx1, y2: hy1, stroke: ink(.32), 'stroke-width': 1 }, gSky)
      pointerElsRef.current[b.id] = pointer
      const glyph = mk('text', { x: px, y: py, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 21, fill: INK, cursor: 'pointer', class: styles.planetGlyph }, gSky)
      glyph.textContent = b.g
      glyphElsRef.current[b.id] = glyph
      const [dx, dy] = pt(b.at, b.r - 24)
      const deg = mk('text', { x: dx, y: dy, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 9.6, 'letter-spacing': .5, fill: ink(.72), class: styles.microLabel }, gSky)
      const selRing = mk('circle', {
        cx: px, cy: py, r: 17, fill: 'none', stroke: LIVE, 'stroke-width': 1, opacity: 0,
      }, gSky)
      selRing.style.filter = 'drop-shadow(0 0 6px color-mix(in srgb, var(--cyan) 60%, transparent))'
      selRingsRef.current[b.id] = selRing
      const hit = mk('circle', { cx: px, cy: py, r: 22, fill: 'transparent', cursor: 'pointer' }, gSky)
      const onClick = (e: Event) => { e.stopPropagation(); onSelectRef.current(b.id) }
      hit.addEventListener('click', onClick)
      glyph.addEventListener('click', onClick)
      SWEEP.push({ id: b.id, lon: b.lon, px, py, glyphEl: glyph, degEl: deg, lastS: Math.floor(b.lon / 30), range: RANGES.get(b.id) })
    })

    // angle labels
    const ANGLE_LBL: Record<string, { x: number; y: number; anchor: string }> = {
      asc: { x: 14, y: 442, anchor: 'start' }, dsc: { x: 886, y: 442, anchor: 'end' },
      mc: { x: 398, y: 26, anchor: 'middle' }, ic: { x: 502, y: 882, anchor: 'middle' },
    }
    if (timeKnown) ANGLES.forEach(ax => {
      const cfg = ANGLE_LBL[ax.id]
      const t = mk('text', { x: cfg.x, y: cfg.y, 'text-anchor': cfg.anchor, 'font-size': 11, 'letter-spacing': 2, fill: ink(.85), class: styles.angleLabel }, gSky)
      t.textContent = ax.n
      const d = mk('text', { x: cfg.x, y: cfg.y + 14, 'text-anchor': cfg.anchor, 'font-size': 8.6, 'letter-spacing': .5, fill: ink(.5), class: styles.microLabel }, gSky)
      SWEEP.push({ id: ax.id, lon: ax.lon, px: cfg.x, py: cfg.y, glyphEl: null, degEl: d, lastS: Math.floor(ax.lon / 30) })
    })

    // fiducials + offset arc (always drawn)
    {
      const [t0x, t0y] = pt(0, 408), [t1x, t1y] = pt(0, 436)
      mk('line', { x1: t0x, y1: t0y, x2: t1x, y2: t1y, stroke: COPPER, 'stroke-width': 1, opacity: .9 }, gFid)
      const [s0x, s0y] = pt(AY, 408), [s1x, s1y] = pt(AY, 436)
      mk('line', { x1: s0x, y1: s0y, x2: s1x, y2: s1y, stroke: COPPER, 'stroke-width': 1, opacity: .9, 'stroke-dasharray': '3 3' }, gFid)
      mk('path', { d: arcPath(0, AY, 426), fill: 'none', stroke: COPPER, 'stroke-width': 1.2, opacity: .85 }, gFid)
      const [mx, my] = pt(AY / 2, 449)
      const lbl = mk('text', { x: mx, y: my, 'text-anchor': 'middle', 'font-size': 12.5, 'letter-spacing': 1.5, fill: COPPER, class: styles.deltaLabel }, gFid)
      lbl.textContent = 'Δ ' + dms(AY)
      const [ax0, ay0] = pt(0, 452)
      const l1 = mk('text', { x: ax0, y: ay0, 'text-anchor': 'middle', 'font-size': 8.6, 'letter-spacing': 1, fill: COPPER, opacity: .85, class: styles.microLabel }, gFid)
      l1.textContent = '0°' + SG[0] + ' TROPICAL'
      const [bx, by] = pt(AY, 452)
      const l2 = mk('text', { x: bx, y: by - 14, 'text-anchor': 'end', 'font-size': 8.6, 'letter-spacing': 1, fill: COPPER, opacity: .85, class: styles.microLabel }, gFid)
      l2.textContent = '0°' + SG[0] + ' SIDEREAL'
    }

    // pulse fx on sign-cross during rotation
    let suppressFx = true
    const pulse = (sw: Sweep) => {
      if (suppressFx) return
      const c = mk('circle', { cx: sw.px, cy: sw.py, r: 5, fill: 'none', stroke: COPPER, 'stroke-width': 1.4, opacity: .9 }, gFx)
      const t0 = performance.now()
      const anim = (now: number) => {
        const p = Math.min(1, (now - t0) / 560)
        c.setAttribute('r', String(5 + p * 27)); c.setAttribute('opacity', String((1 - p) * .9))
        if (p < 1) requestAnimationFrame(anim); else gFx.removeChild(c)
      }
      requestAnimationFrame(anim)
      if (sw.glyphEl) { sw.glyphEl.style.setProperty('fill', COPPER); setTimeout(() => sw.glyphEl?.style.setProperty('fill', selectedIdRef.current === sw.id ? LIVE : INK), 620) }
    }

    // the core: rotate the band by −a; planets stay; degrees recount
    const setA = (a: number) => {
      aRef.current = a
      gBand.setAttribute('transform', 'rotate(' + (-a) + ' ' + CX + ' ' + CY + ')')
      glyphEls.forEach(o => o.el.setAttribute('transform', 'rotate(' + a + ' ' + o.x + ' ' + o.y + ')'))
      const q = AY > 0 ? a / AY : 0
      gNumT.setAttribute('opacity', ((1 - q) * NUMOP).toFixed(3))
      gNumS.setAttribute('opacity', (q * NUMOP).toFixed(3))
      if (deltaRef?.current) deltaRef.current.textContent = dms(a)
      SWEEP.forEach(sw => {
        const dl = norm(sw.lon - a), s = Math.floor(dl / 30)
        const range = sw.range && (q < 0.5 ? sw.range.tropical : sw.range.sidereal)
        if (range) {
          // No pulse either: the noon placeholder crossing a boundary is not an event.
          sw.degEl.textContent = rangeStr(range)
          sw.lastS = s
          return
        }
        sw.degEl.textContent = dms(dl % 30) + ' ' + SG[s]
        if (s !== sw.lastS) { pulse(sw); sw.lastS = s }
      })
    }

    // treatment visibility
    ;(gNames as SVGElement).style.display = variant === 'B' ? '' : 'none'
    ;(gNums as SVGElement).style.display = variant === 'B' ? '' : 'none'
    ;(gGhost as SVGElement).style.display = variant === 'B' ? '' : 'none'
    ;(gRims as SVGElement).style.display = variant === 'B' ? '' : 'none'
    ;(gNak as SVGElement).style.display = variant === 'C' ? '' : 'none'
    ;(gStarsIn as SVGElement).style.display = variant === 'C' ? '' : 'none'
    if (variant === 'B') rebuildNames()

    apiRef.current = { setA, AY }
    setA(frame === 'sidereal' ? AY : 0)
    suppressFx = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── animate on frame change (the shift) ──
  useEffect(() => {
    const api = apiRef.current
    if (!api) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = frame === 'sidereal' ? api.AY : 0
    const from = aRef.current
    if (Math.abs(from - target) < 1e-4) { api.setA(target); return }
    if (reduced) { api.setA(target); return }
    const DUR = 2600
    const ease = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    let raf = 0
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / DUR)
      api.setA(from + (target - from) * ease(p))
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [frame])

  // ── selection isolates the body: cyan glyph, pointer, ring + aspect lines,
  //    everything else dimmed (matches AXIS.dc.html buildSky selection state) ──
  useEffect(() => {
    onSelectRef.current = (id: string) => onSelect?.(id === selected ? null : id)
    selectedIdRef.current = selected
  })
  useEffect(() => {
    const map = aspectElsRef.current
    const kinds = aspectKindRef.current
    const all = new Set<SVGElement>()
    Object.values(map).forEach(a => a.forEach(l => all.add(l)))
    // restore every aspect line to its frame-invariant base
    all.forEach(l => {
      const kind = kinds.get(l)
      l.setAttribute('opacity', '1')
      l.style.setProperty('stroke', aspectStroke(kind ?? 'hard'))
      l.setAttribute('stroke-width', '1')
    })
    if (selected) {
      const mine = new Set(map[selected] || [])
      all.forEach(l => {
        if (mine.has(l)) { l.style.setProperty('stroke', LIVE); l.setAttribute('stroke-width', '1.2') }
        else l.setAttribute('opacity', '.28')
      })
    }
    // Selected body: cyan glyph, cyan pointer line, cyan ring (+glow); the rest
    // return to their resting fills.
    Object.entries(glyphElsRef.current).forEach(([id, el]) =>
      el.style.setProperty('fill', id === selected ? LIVE : INK))
    Object.entries(pointerElsRef.current).forEach(([id, el]) =>
      el.style.setProperty('stroke', id === selected ? LIVE : ink(.32)))
    Object.entries(selRingsRef.current).forEach(([id, el]) =>
      el.setAttribute('opacity', id === selected ? '1' : '0'))
  }, [selected])

  // Esc closes the expanded stage, and the page behind it does not scroll.
  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Open on something worth reading: the selected body, else the Sun. The
    // stage is several screens wide on a phone and taller than a laptop
    // viewport, and both its top-left corner and its centre are empty sky.
    const stage = stageRef.current
    if (stage) {
      const target = glyphElsRef.current[selectedIdRef.current ?? 'sun'] ?? glyphElsRef.current['sun']
      const box = stage.getBoundingClientRect()
      const at = target?.getBoundingClientRect()
      stage.scrollLeft = at
        ? stage.scrollLeft + (at.left + at.width / 2) - (box.left + box.width / 2)
        : (stage.scrollWidth - stage.clientWidth) / 2
      stage.scrollTop = at
        ? stage.scrollTop + (at.top + at.height / 2) - (box.top + box.height / 2)
        : (stage.scrollHeight - stage.clientHeight) / 2
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [expanded])

  return (
    <div className={`${styles.root} ${expanded ? styles.rootExpanded : ''}`}>
      <div className={styles.stage} ref={stageRef}>
      <svg
        ref={svgRef}
        className={styles.wheel}
        viewBox="-50 -50 1000 1000"
        role="img"
        aria-label="Frame-shift chart wheel: one sky, the zodiac ring rotates between tropical and sidereal alignment"
        onClick={() => onSelect?.(null)}
      />
      </div>
      <button
        type="button"
        className={styles.expandBtn}
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
      >{expanded ? 'CLOSE' : 'EXPAND WHEEL'}</button>
      <div className={styles.legend}>
        <span><i className={styles.lineHard} />CONJUNCTION · SQUARE · OPPOSITION</span>
        <span><i className={styles.lineSoft} />TRINE · SEXTILE</span>
        <span><i className={styles.dotSel} />SELECTED</span>
        <span><i className={styles.deltaMark}>Δ</i>OFFSET ARC</span>
      </div>
    </div>
  )
}
