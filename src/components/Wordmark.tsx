import Link from 'next/link'
import styles from './Wordmark.module.css'

/** AXIS and its descriptor. The X is copper, flat (DOCTRINE.md: COLOR SYSTEM). */
export default function Wordmark({ home = false }: { home?: boolean }) {
  const mark = (
    <>
      <span className={styles.word}>A<i>X</i>IS</span>
      <span className={styles.line}><span>DUAL-SYSTEM</span> <span>ASTROLOGY</span></span>
    </>
  )
  const cls = `${styles.mark} ${home ? styles.home : ''}`
  return home
    ? <div className={cls}>{mark}</div>
    : <Link href="/" className={cls} aria-label="AXIS, dual-system astrology. Home">{mark}</Link>
}
