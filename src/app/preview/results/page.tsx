// A preview of the results page on a made-up chart, for review before it
// replaces DossierView. No model call and no payment. Never served in production.
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { calculateDualChart } from '@/lib/astro-calc'
import { EXAMPLE_BIRTH } from '@/lib/letter/examples'
import ResultsPreview from './ResultsPreview'

export const metadata: Metadata = { title: 'Results preview — AXIS', robots: { index: false, follow: false } }

export default function Page() {
  if (process.env.VERCEL_ENV === 'production') notFound()
  return <ResultsPreview chart={calculateDualChart(EXAMPLE_BIRTH)} />
}
