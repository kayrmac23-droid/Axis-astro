import type { Metadata,Viewport } from 'next'
import { Cinzel, Courier_Prime, Newsreader } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import Starfield from '@/components/Starfield'
import './globals.css'

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-cinzel',
  display: 'swap',
})

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: 'variable',
  // The optical-size axis: finer strokes in headings, sturdier ones in text.
  axes: ['opsz'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
})

const courierPrime = Courier_Prime({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-courier',
  display: 'swap',
})

const SITE_TITLE = 'AXIS — Precision Dual-System Astrology'
const SITE_DESCRIPTION = 'Two zodiacs, two accounts of one person, each read in its own technique. AXIS holds the divergence open and never merges them.'

// The share image and the icons are file conventions in this folder
// (opengraph-image.png, icon.svg, apple-icon.png). On Vercel, Next resolves
// their absolute URLs from the deployment's own address, so no metadataBase.
export const metadata: Metadata = {
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: 'AXIS',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cinzel.variable} ${newsreader.variable} ${courierPrime.variable}`}>
      <body>
        <Starfield />
        <SiteHeader />
        {children}
        <SiteFooter />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}
