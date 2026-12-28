import type { Metadata } from 'next'
import CastFlow from '@/components/axis/CastFlow'
import { letterEnabled } from '@/lib/letter-flag'

export const metadata: Metadata = {
  title: 'Cast your chart — AXIS',
  description: 'Your birth in two zodiacs, Tropical and Sidereal, and a reading of how the two accounts live together.',
}

export default function CastPage() {
  return <CastFlow letter={letterEnabled()} />
}
