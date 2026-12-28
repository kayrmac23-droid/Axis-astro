import Landing from '@/components/axis/Landing'
import { calculateDualChart } from '@/lib/astro-calc'
import { buildReadoutRows } from '@/lib/readout'
import { SAMPLE_BIRTH, SAMPLE_CHAPTERS } from '@/lib/sample-reading'

export default function Home() {
  const chart = calculateDualChart(SAMPLE_BIRTH)
  const source = SAMPLE_CHAPTERS.find(c => c.bodies.join() === 'sun')?.source
  return (
    <Landing
      rows={buildReadoutRows(chart)}
      ayanamsa={chart.ayanamsa}
      sun={{ tropical: source?.tropical.says, sidereal: source?.sidereal.says, together: source?.together }}
      quote={SAMPLE_CHAPTERS.find(c => c.bodies.join() === 'mars,venus')?.keep ?? ''}
    />
  )
}
