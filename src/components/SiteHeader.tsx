'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSyncExternalStore } from 'react'
import { loadSavedChart } from '@/lib/saved-chart'
import styles from './SiteHeader.module.css'

// Another tab casting or forgetting a chart; the same tab re-reads on navigation.
const watch = (f: () => void) => { window.addEventListener('storage', f); return () => window.removeEventListener('storage', f) }

export default function SiteHeader() {
  const pathname = usePathname()
  // The last chart this browser cast (lib/saved-chart). Nothing on the server.
  const saved = useSyncExternalStore(watch, () => loadSavedChart() !== null, () => false)
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.mark} aria-label="AXIS, home">A<i>X</i>IS</Link>
      <nav className={styles.nav} aria-label="Main navigation">
        {pathname !== '/sample' && <Link href="/sample">Read a sample</Link>}
        {pathname !== '/cast' && (saved
          ? <Link href="/cast#mine">My chart</Link>
          : pathname !== '/' && <Link href="/cast">Cast your chart</Link>)}
      </nav>
    </header>
  )
}
