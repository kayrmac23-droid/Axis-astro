import type { Metadata } from 'next'

// page.tsx is a client component and cannot export metadata, so it lives here.
export const metadata: Metadata = {
  title: 'Compatibility — AXIS',
  description: 'Two charts read together in both zodiacs: the Tropical contacts and composite, with every contact where one person changes sign in the Sidereal frame named and left standing.',
}

export default function SynastryLayout({ children }: { children: React.ReactNode }) {
  return children
}
