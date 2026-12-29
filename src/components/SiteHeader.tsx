'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import styles from './SiteHeader.module.css'

const NAV = [
  { href: '/method', label: 'Method' },
  { href: '/sample', label: 'Sample' },
  { href: '/synastry', label: 'Synastry' },
  { href: '/guides', label: 'Guides' },
]

export default function SiteHeader() {
  const pathname = usePathname()

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="AXIS, home">
          <span className={styles.logo}>A<i>X</i>IS</span>
          <span className={styles.descriptor}>DUAL-SYSTEM ASTROLOGY</span>
        </Link>

        <nav className={styles.nav} aria-label="Main navigation">
          {NAV.map(item => (
            <Link
              key={item.href}
              href={item.href}
              className={styles.link}
              aria-current={pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link href="/#get-reading" className={styles.cast}>Cast your chart</Link>
      </div>
    </header>
  )
}
