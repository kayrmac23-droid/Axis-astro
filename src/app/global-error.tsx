'use client'
// Last-resort boundary for an error in the root layout itself. It replaces the
// whole document, so it renders its own <html>/<body> and cannot rely on the
// global stylesheet or fonts — the few styles it needs are inline, in the site's
// own palette (void background, copper accent).
import { useEffect } from 'react'

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('[AXIS_CLIENT_ERROR] root layout', error)
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', background: '#02030a', color: '#cfcbd8', fontFamily: 'Georgia, serif', display: 'grid', placeItems: 'center', padding: 16 }}>
        <title>AXIS — something broke</title>
        <main style={{ maxWidth: 520 }}>
          <h1 style={{ fontWeight: 400, fontSize: 38, color: '#f1eff6' }}>AXIS hit an error</h1>
          <p style={{ lineHeight: 1.6 }}>Your chart is not the problem. Try again, or reload the page.</p>
          <button type="button" onClick={() => retry()}
            style={{ marginTop: 8, padding: '14px 30px 16px', background: '#cb6a43', color: '#02030a', border: 0, font: '600 21px Georgia, serif', cursor: 'pointer' }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
