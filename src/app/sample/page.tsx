import type { Metadata } from 'next'
import SampleReading from '@/components/axis/SampleReading'
import { calculateDualChart } from '@/lib/astro-calc'
import { SAMPLE_BIRTH, SAMPLE_OTHER } from '@/lib/sample-reading'

export const metadata: Metadata = {
  title: 'A sample reading — AXIS',
  description: 'A full AXIS reading of a test chart: how the Tropical and Sidereal accounts of one person live together, then each on its own, and the chart behind both.',
}

export default function SamplePage() {
  return <SampleReading data={calculateDualChart(SAMPLE_BIRTH)} other={calculateDualChart(SAMPLE_OTHER)} />
}
