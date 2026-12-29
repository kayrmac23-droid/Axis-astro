// lib/sky-wheel/palette.ts
// The wheel's colours, read from the tokens in globals.css so that file stays
// the one place a colour is set. Canvas cannot read a CSS variable.
type Rgb = [number, number, number]

export interface Palette {
  text: string
  text2: string
  /** The metal, as set. */
  ring: string
  live: string
  mono: string
  /** The metal under more or less light. `glare` 0–1 runs from pure lit copper
   *  to a highlight, `dim` scales it towards black. Every copper on the wheel
   *  comes from here, so one token tunes the lot (DOCTRINE: COLOR SYSTEM). */
  metal: (glare: number, dim?: number, alpha?: number) => string
}

/** Sunlight on the metal. Plain white would turn the highlights pink. */
const GLARE: Rgb = [255, 240, 214]

export function metalFrom([r, g, b]: Rgb): Palette['metal'] {
  const full = 255 / Math.max(r, g, b, 1)
  return (glare, dim = 1, alpha = 1) => {
    const [R, G, B] = [r, g, b].map((v, i) => Math.round((v * full + (GLARE[i] - v * full) * glare) * dim))
    return `rgba(${R},${G},${B},${+alpha.toFixed(3)})`
  }
}

export function paletteOf(el: Element, c: CanvasRenderingContext2D): Palette {
  const css = getComputedStyle(el)
  const v = (name: string) => css.getPropertyValue(name).trim()
  // A canvas gives any opaque CSS colour back as #rrggbb.
  c.fillStyle = v('--ring')
  const hex = String(c.fillStyle)
  const ring = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb
  return { text: v('--heading'), text2: v('--body'), ring: hex, live: v('--live'), mono: css.fontFamily, metal: metalFrom(ring) }
}
