// lib/sky-wheel/palette.ts
import type { Palette } from './engine'

// Canvas cannot read a CSS variable, so the tokens are resolved once from the
// element itself. globals.css stays the one place a colour is set.
export function paletteOf(el: Element): Palette {
  const css = getComputedStyle(el)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    text: v('--text'), text2: v('--text-2'), copper: v('--copper'), copperBright: v('--copper-bright'),
    copperLight: v('--copper-light'), violet: v('--violet-light'), cyan: v('--cyan'), void: v('--void'), mono: css.fontFamily,
  }
}
