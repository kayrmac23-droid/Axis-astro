import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Synastry — AXIS',
  description: 'Two charts read together in both zodiacs. Synastry comes with the AXIS subscription, which is not open yet.',
}

export default function SynastryLayout({ children }: { children: React.ReactNode }) {
  return children
}
