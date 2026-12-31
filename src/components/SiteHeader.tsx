'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Wordmark from './Wordmark'
import styles from './SiteHeader.module.css'

const NAV = [
  { href: '/method', label: 'Method' },
  { href: '/sample', label: 'Sample' },
  { href: '/synastry', label: 'Compatibility' },
  { href: '/guides', label: 'Guides' },
]

/** The layout renders this with no variant. The home page has two faces (the
 *  landing and a chart), so there it steps aside and page.tsx renders the one
 *  that fits. */
export default function SiteHeader({ variant }: { variant?: 'home' | 'bar' }) {
  const pathname = usePathname()
  if (pathname === '/' && !variant) return null
  const home = variant === 'home'

  return (
    <header className={`${styles.header} ${home ? styles.home : ''}`}>
      <Wordmark home={home} />
      <nav className={styles.nav} aria-label="Main navigation">
        {NAV.map(item => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
          return (
            <Link key={item.href} href={item.href} className={styles.link} aria-current={active ? 'page' : undefined}>
              {item.label}
            </Link>
          )
        })}
      </nav>
    </header>
  )
}
