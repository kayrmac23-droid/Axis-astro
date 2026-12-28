import { BODY_PATHS } from '@/lib/sky-wheel/glyphs'
import styles from './axis.module.css'

/** A body's glyph as line art. The text glyphs are drawn as emoji on some phones. */
export default function BodyGlyph({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 24 24" className={styles.glyph} aria-hidden="true">
      <path d={BODY_PATHS[id === 'ketu' ? 'rahu' : id]} transform={id === 'ketu' ? 'matrix(1 0 0 -1 0 24)' : undefined} />
    </svg>
  )
}
