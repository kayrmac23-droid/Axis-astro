import type { Metadata } from 'next'
import PairFlow from '@/components/axis/PairFlow'

export const metadata: Metadata = {
  title: 'With someone — AXIS',
  description: 'Two births read together: the contacts between your charts, what you make as a pair, and both charts in both zodiacs.',
}

export default function SynastryPage() {
  return <PairFlow />
}
