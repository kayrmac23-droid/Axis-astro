import { BODY_PATHS, SIGN_PATHS } from '@/lib/sky/glyphs'
import { SIGN_NAMES } from '@/lib/readout'

/** AXIS's own glyph for a body (readout row id) or a sign (its name). */
export default function Glyph({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  const d = BODY_PATHS[name] ?? SIGN_PATHS[(SIGN_NAMES as readonly string[]).indexOf(name)]
  if (!d) return null
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`ax-glyph ${className ?? ''}`} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
