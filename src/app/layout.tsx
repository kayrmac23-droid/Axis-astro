import type { Metadata,Viewport } from 'next'
import { Cinzel, Newsreader, Courier_Prime } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import './globals.css'

// AXIS, TROPICAL and SIDEREAL, nowhere else.
const cinzel = Cinzel({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-cinzel',
  display: 'swap',
})

// Everything read, pressed or filled in. Variable in weight and optical size,
// so a headline and a caption are drawn for their size.
const newsreader = Newsreader({
  subsets: ['latin'],
  weight: 'variable',
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-newsreader',
  display: 'swap',
})

// Positions only: degrees, signs, houses.
const courierPrime = Courier_Prime({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-courier',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'AXIS — Precision Dual-System Astrology',
  description: 'You have two birth charts, one measured by the seasons and one by the stars. AXIS brings both into one reading of how they live together in you.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#02030a',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cinzel.variable} ${newsreader.variable} ${courierPrime.variable}`}>
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
