'use client'
import { useEffect, useState } from 'react'
import { lahiriAyanamsaForDate } from '@/lib/ayanamsa'
import { dms } from '@/lib/readout'

// The footer's "LAHIRI TODAY" value. The page is prerendered, so a value
// computed on the server is the build date's, frozen until the next deploy.
// It renders the server's value first (so hydration agrees), then replaces it
// with the visitor's own date after mount.
export default function TodayOffset({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial)
  useEffect(() => {
    // Deferred a tick, as page.tsx does for the saved chart: never a
    // synchronous setState inside the effect.
    const id = setTimeout(() => {
      const now = new Date()
      setValue(dms(lahiriAyanamsaForDate(now.getFullYear(), now.getMonth() + 1, now.getDate())))
    }, 0)
    return () => clearTimeout(id)
  }, [])
  return <>{value}</>
}
