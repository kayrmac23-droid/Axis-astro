'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Wordmark from './Wordmark'
import styles from './SiteHeader.module.css'

/** AXIS, and Log in at the top right. Every other link is in the footer.
 *
 *  The layout renders this with no variant. The home page has two faces (the
 *  landing and a chart), so there it steps aside and page.tsx renders the one
 *  that fits. */
export default function SiteHeader({ variant }: { variant?: 'home' | 'bar' }) {
  const pathname = usePathname()
  if (pathname === '/' && !variant) return null
  const home = variant === 'home'

  return (
    <header className={`${styles.header} ${home ? styles.home : ''}`}>
      <Wordmark home={home} />
      <Link href="/login" className={styles.login} aria-current={pathname === '/login' ? 'page' : undefined}>Log in</Link>
    </header>
  )
}
