'use client'
import { useEffect, useState } from 'react'
import type { SkyNowData } from '@/app/api/sky-now/route'

/** The sky as it is now (/api/sky-now), or null until it arrives. The pages
 *  read without it, so a failure is only a missing picture. */
export function useSkyNow(): SkyNowData | null {
  const [sky, setSky] = useState<SkyNowData | null>(null)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/sky-now', { signal: ctrl.signal })
      .then(r => (r.ok ? (r.json() as Promise<SkyNowData>) : Promise.reject(new Error(String(r.status)))))
      .then(setSky)
      .catch(() => { /* no picture */ })
    return () => ctrl.abort()
  }, [])
  return sky
}
