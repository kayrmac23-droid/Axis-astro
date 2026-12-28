import type { Metadata } from 'next'
import Link from 'next/link'
import styles from '@/components/axis/axis.module.css'

export const metadata: Metadata = {
  title: 'Privacy — AXIS',
  description: 'What Axis does with your birth details: what is sent where, what is kept, and for how long.',
}

// ⚠ This page describes what the code does. When a data flow changes — a new
// third party, a new thing cached, a TTL moved — change this page in the same
// PR. Sources of truth: letter/write.ts (readerBlock) and interpretation-engine.ts
// for what the AI service receives (privacy-ai-inputs.test.ts holds this page to
// them), reading-cache.ts (TTL_SECONDS),
// reading-thread.ts (THREAD_TTL_SECONDS), api/geocode (GEO_CACHE_TTL_SECONDS),
// route-rate-limiter.ts (QUOTA_TTL_SECS), saved-chart.ts, analytics.ts, layout.tsx.

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <div className={styles.column}>
        <h1>What happens to your birth details</h1>
        <p>
          A chart needs a date, a time and a place. Here is exactly where those go, what is kept, and for how long.
          There are no accounts, and nothing is sold.
        </p>
        <section className={styles.s}>
          <h2>Date, time and place of birth</h2>
          <p className={styles.p}>
            You enter a birth date, a birth time (or mark it unknown) and a place. To read yourself
            with someone, you enter the same for a second person, so only do that if they agree.
            Axis does not ask for a name, an email address or any account details.
          </p>
        </section>
        <section className={styles.s}>
          <h2>Outside services, each given only what it needs</h2>
          <p className={styles.p}>
            <strong>Place search.</strong> The text you type into the place field is sent, from our
            server, to two OpenStreetMap-based services to find coordinates: Komoot&rsquo;s Photon
            as you type, for suggestions, and OpenStreetMap&rsquo;s Nominatim when you press Enter
            or Search. Your own IP address is not passed on.
          </p>
          <p className={styles.p}>
            <strong>Pluto&rsquo;s position.</strong> Only for a birth before 1885 or after 2099: the
            moment of birth (as a UTC date and time, with no place) is sent, from our server, to
            NASA JPL&rsquo;s Horizons service to look up Pluto. For every other birth, Pluto is
            calculated on our server.
          </p>
          <p className={styles.p}>
            <strong>The reading.</strong> The chart is calculated on our server. The AI service that
            writes the reading (Anthropic) receives the calculated planetary positions, signs,
            houses and aspects, whether your birth time is known, your age in years and the dates of
            your current planetary period. It is not sent your birth date, time or place.
          </p>
        </section>
        <section className={styles.s}>
          <h2>Everything expires on its own</h2>
          <p className={styles.p}>
            <strong>Readings</strong> are cached for up to 30 days so that opening the same chart
            again does not regenerate it. The cache is looked up by a fingerprint computed from the
            birth details, not by the details themselves, though anyone holding the same details
            could compute the same fingerprint.
          </p>
          <p className={styles.p}>
            <strong>The reading in progress</strong> (each part, so later parts can build on earlier
            ones) is kept for 24 hours.
          </p>
          <p className={styles.p}>
            <strong>Place searches</strong> are cached for 30 days, looked up by a fingerprint of
            the search text, so repeat searches do not hit OpenStreetMap again.
          </p>
          <p className={styles.p}>
            <strong>Your IP address</strong> is used to apply rate limits and daily reading limits,
            and is kept for at most 48 hours for that purpose.
          </p>
          <p className={styles.p}>
            <strong>Your birth details themselves</strong> are not saved to any database. The last
            chart you cast is remembered in this browser only (its local storage, never sent
            anywhere) for up to 30 days, so you can reopen your reading after closing the tab.
            Choose &ldquo;Forget it&rdquo; where you cast a chart, or clear this site&rsquo;s data,
            to remove it.
          </p>
        </section>
        <section className={styles.s}>
          <h2>Counting visits, not reading charts</h2>
          <p className={styles.p}>
            Axis uses Vercel Web Analytics and Speed Insights to count page views and measure load
            times, and PostHog to count a small set of named events, such as a chart being
            calculated or a part of a reading finishing. PostHog stores a random identifier in your
            browser. Neither is sent your birth details, neither records your screen, and Axis does
            not track clicks automatically. If your browser sends Do Not Track, PostHog is not used.
          </p>
          <p className={styles.p}>
            <strong>Your marks on your reading.</strong> If you mark a chapter &ldquo;that&rsquo;s
            me&rdquo; or &ldquo;not me&rdquo;, that mark is sent to PostHog as one of those named
            events, with the text of that chapter, so Axis can learn which readings land. It is
            never sent with your birth details. The marks appear only where PostHog is in use.
          </p>
        </section>
        <div className={`${styles.row} ${styles.end}`}><Link href="/cast" className={styles.btn}>Cast your chart</Link></div>
      </div>
    </main>
  )
}
