'use client'
import { useState, useRef, useEffect, useId } from 'react'
import styles from './BirthForm.module.css'
import { SUGGEST_MIN_CHARS, SUGGEST_DEBOUNCE_MS } from '@/lib/place-suggest'
import {
  checkBirthDate, checkBirthTime, to24Hour, CHOOSE_HALF_DAY, type FieldCheck, type HalfDay,
} from '@/lib/birth-form'

interface BirthFormProps {
  onSubmit: (data: Record<string, string>) => void
  loading: boolean
  submitLabel?: string
}

interface GeoResult {
  display_name: string
  lat: string
  lon: string
}

// Beside a row: what is missing, what is wrong, or that it is set. Announced, so
// a reader who cannot see the row turn red still hears why READY never comes.
function RowStatus({ check }: { check: FieldCheck }) {
  const tone = check.state === 'ok' ? styles.rowStatusLive : check.state === 'invalid' ? styles.rowStatusError : ''
  return <span className={`${styles.rowStatus} ${tone}`} role="status">{check.note}</span>
}

export default function BirthForm({ onSubmit, loading, submitLabel = 'Begin the AXIS reading' }: BirthFormProps) {
  const [formData, setFormData] = useState({
    year: '',
    month: '',
    day: '',
    hour: '',
    minute: '',
    // Never a default: the wrong half of the day casts someone else's chart.
    ampm: '' as HalfDay | '',
    location: '',
    latitude: '',
    longitude: '',
    timezone: '',
    tzName: '',
  })
  const [birthTimeUnknown, setBirthTimeUnknown] = useState(false)
  const [locationSuggestions, setLocationSuggestions] = useState<GeoResult[]>([])
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationConfirmed, setLocationConfirmed] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  // Shown in the place field's meta slot when a search returns nothing usable.
  const [searchNotice, setSearchNotice] = useState('')
  const geocodeAbortRef = useRef<AbortController | null>(null)
  const suggestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const formId = useId()
  const placeId = `${formId}-birth-place`
  const listboxId = `${formId}-location-listbox`

  // Noon stands in for an unknown time. What the reader typed is kept, so
  // switching the card off again never leaves noon behind as their birth time.
  const time = birthTimeUnknown ? { hour: '12', minute: '0', ampm: 'PM' as const } : formData
  const dateCheck = checkBirthDate(formData)
  const timeCheck = checkBirthTime(time)
  const time24 = timeCheck.state === 'ok' && time.ampm
    ? { hour: to24Hour(time.hour, time.ampm), minute: Number(time.minute) }
    : null

  useEffect(() => {
    return () => {
      geocodeAbortRef.current?.abort()
      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current)
    }
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (name === 'location') {
      // Typing offers suggestions after a pause (suggestLocation, below). Those
      // come from Photon; Nominatim's usage policy forbids autocomplete against
      // its public API, so the full search still runs only on Enter or SEARCH.
      setLocationConfirmed(false)
      setActiveSuggestion(-1)
      setSearchNotice('')
      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current)
      geocodeAbortRef.current?.abort()
      const query = value.trim()
      if (query.length < SUGGEST_MIN_CHARS) { setLocationSuggestions([]); return }
      suggestTimerRef.current = setTimeout(() => suggestLocation(query), SUGGEST_DEBOUNCE_MS)
    }
  }

  // Type-ahead. Quiet by design: a failed or empty suggestion shows nothing and
  // leaves the explicit search as the way forward, so it never raises a notice.
  const suggestLocation = async (query: string) => {
    const controller = new AbortController()
    geocodeAbortRef.current = controller
    try {
      const res = await fetch(`/api/geocode?mode=suggest&q=${encodeURIComponent(query)}`, { signal: controller.signal })
      const data = res.ok ? await res.json() : []
      if (!controller.signal.aborted) setLocationSuggestions(Array.isArray(data) ? data : [])
    } catch { /* aborted or offline — the SEARCH button still works */ }
  }

  const canSearch = formData.location.trim().length > 2 && !locationConfirmed

  const handleLocationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && (activeSuggestion < 0 || !locationSuggestions.length)) {
      // Enter searches; it never submits the form from the place field.
      e.preventDefault()
      if (canSearch) searchLocation(formData.location.trim())
      return
    }
    if (!locationSuggestions.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveSuggestion(i => Math.min(i + 1, locationSuggestions.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveSuggestion(i => Math.max(i - 1, -1))
    } else if (e.key === 'Enter' && activeSuggestion >= 0) {
      e.preventDefault()
      selectLocation(locationSuggestions[activeSuggestion])
    } else if (e.key === 'Escape') {
      setLocationSuggestions([])
      setActiveSuggestion(-1)
    }
  }

  const searchLocation = async (query: string) => {
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current)
    if (geocodeAbortRef.current) geocodeAbortRef.current.abort()
    geocodeAbortRef.current = new AbortController()
    setLocationLoading(true)
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`, { signal: geocodeAbortRef.current.signal })
      const data = await res.json()
      setSearchNotice(
        res.status === 429 ? 'SEARCH BUSY · TRY AGAIN'
          : !res.ok ? 'SEARCH FAILED · TRY AGAIN'
          : Array.isArray(data) && data.length === 0 ? 'NO MATCHES'
          : '',
      )
      // The endpoint returns an array on every path, but guard defensively so a
      // non-array body (e.g. an intermediary error page) can never crash the
      // suggestion list's .map() render.
      setLocationSuggestions(Array.isArray(data) ? data : [])
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') setLocationSuggestions([])
    } finally {
      setLocationLoading(false)
    }
  }

  const getUtcOffsetFromTzName = (tzName: string, year: number, month: number, day: number, hour: number, minute: number): string | null => {
    try {
      // Create a UTC-based Date that represents the wall-clock time in the target timezone.
      // We use a UTC timestamp matching the calendar values; Intl then maps it to the
      // correct UTC offset for that timezone at that calendar date (DST-aware).
      // Pad the year to 4 digits — otherwise an early-CE year (e.g. 50) yields a
      // non-ISO string that parses to Invalid Date, and this lookup silently falls
      // back to the rough longitude-based offset instead of the real DST/LMT offset.
      const isoStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00Z`
      const date = new Date(isoStr)
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tzName,
        timeZoneName: 'longOffset'
      }).formatToParts(date)
      const offsetStr = parts.find(p => p.type === 'timeZoneName')?.value ?? ''
      if (offsetStr === 'GMT') return '0'
      const m = offsetStr.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/)
      if (m) {
        const sign = m[1] === '+' ? 1 : -1
        const hours = parseInt(m[2])
        const minutes = parseInt(m[3] ?? '0')
        return String(sign * (hours + minutes / 60))
      }
    } catch { /* Intl not available for this timezone */ }
    return null
  }

  const selectLocation = async (result: GeoResult) => {
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current)
    geocodeAbortRef.current?.abort()
    // Fallback: rough estimate from longitude (±15°/hour)
    let tz = String(Math.round(parseFloat(result.lon) / 15))
    let tzName = ''

    try {
      const tzAbort = new AbortController()
      const tzTimeout = setTimeout(() => tzAbort.abort(), 8000)
      const tzRes = await fetch(
        `/api/timezone?lat=${result.lat}&lon=${result.lon}`,
        { signal: tzAbort.signal }
      ).finally(() => clearTimeout(tzTimeout))

      if (tzRes.ok) {
        const tzData = await tzRes.json()
        tzName = tzData.tzName || ''
      }
    } catch { /* offline or server error — use longitude fallback */ }

    if (tzName) {
      const year = parseInt(formData.year) || new Date().getFullYear()
      const month = parseInt(formData.month) || 1
      const day = parseInt(formData.day) || 1
      const hour = time24?.hour ?? 12
      const minute = time24?.minute ?? 0
      const offset = getUtcOffsetFromTzName(tzName, year, month, day, hour, minute)
      if (offset !== null) tz = offset
    }

    setFormData(prev => ({
      ...prev,
      location: result.display_name.split(',').slice(0, 2).join(','),
      latitude: result.lat,
      longitude: result.lon,
      timezone: tz,
      tzName,
    }))
    setLocationSuggestions([])
    setActiveSuggestion(-1)
    setLocationConfirmed(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.latitude || !formData.longitude) {
      setSubmitError('Please select a location from the suggestions.')
      return
    }
    if (!isValid || !time24) return
    setSubmitError(null)
    const payload: Record<string, string> = {
      ...formData, hour: String(time24.hour), minute: String(time24.minute),
      birthTimeUnknown: String(birthTimeUnknown),
    }
    delete payload.ampm
    onSubmit(payload)
  }

  // Time is required unless the reader has said it is unknown: a blank time sent
  // as noon would carry no birth-time-unknown notice into the reading.
  const dateOk = dateCheck.state === 'ok'
  const timeOk = timeCheck.state === 'ok'
  const placeOk = locationConfirmed
  const setCount = [dateOk, timeOk, placeOk].filter(Boolean).length
  const missing = !dateOk ? 'DATE' : !timeOk ? (timeCheck.note === CHOOSE_HALF_DAY ? 'AM OR PM' : 'TIME') : !placeOk ? 'PLACE' : null
  const isValid = dateOk && timeOk && placeOk
  const placeMeta = placeOk
    ? `${parseFloat(formData.latitude).toFixed(3)} · ${parseFloat(formData.longitude).toFixed(3)}${formData.tzName ? ' · ' + formData.tzName.toUpperCase() : ''}`
    : (formData.location
        ? (locationSuggestions.length ? 'SELECT A RESULT' : searchNotice || 'KEEP TYPING, OR PRESS ENTER TO SEARCH')
        : '')

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      {/* DATE ─────────────────────────────────────────── */}
      <div className={styles.formRow}>
        <span className={styles.rowLabel}>DATE OF BIRTH</span>
        <div className={styles.rowField}>
          <input
            type="text" inputMode="numeric" name="day" placeholder="DD" maxLength={2}
            value={formData.day} onChange={handleChange} required aria-label="Day"
            className={styles.numInput}
          />
          <span className={styles.sep}>·</span>
          <input
            type="text" inputMode="numeric" name="month" placeholder="MM" maxLength={2}
            value={formData.month} onChange={handleChange} required aria-label="Month"
            className={styles.numInput}
          />
          <span className={styles.sep}>·</span>
          <input
            type="text" inputMode="numeric" name="year" placeholder="YYYY" maxLength={4}
            value={formData.year} onChange={handleChange} required aria-label="Year"
            className={`${styles.numInput} ${styles.numInputWide}`}
          />
          <RowStatus check={dateCheck} />
        </div>
      </div>

      {/* TIME ─────────────────────────────────────────── */}
      <div className={`${styles.formRow} ${styles.formRowTop}`}>
        <span className={`${styles.rowLabel} ${styles.rowLabelTime}`}>TIME OF BIRTH</span>
        <div className={styles.timeStack}>
          <div className={styles.rowField} style={{ opacity: birthTimeUnknown ? 0.35 : 1 }}>
            <input
              type="text" inputMode="numeric" name="hour" placeholder="HH" maxLength={2}
              value={time.hour} onChange={handleChange} disabled={birthTimeUnknown}
              required={!birthTimeUnknown} aria-label="Hour" className={styles.numInput}
            />
            <span className={styles.colon}>:</span>
            <input
              type="text" inputMode="numeric" name="minute" placeholder="MM" maxLength={2}
              value={time.minute} onChange={handleChange} disabled={birthTimeUnknown}
              required={!birthTimeUnknown} aria-label="Minute" className={styles.numInput}
            />
            <div className={styles.ampmGroup} role="group" aria-label="AM or PM">
              <button
                type="button"
                className={`${styles.ampmButton} ${time.ampm === 'AM' ? styles.ampmButtonActive : ''}`}
                onClick={() => !birthTimeUnknown && setFormData(prev => ({ ...prev, ampm: 'AM' }))}
                disabled={birthTimeUnknown} aria-pressed={time.ampm === 'AM'}
              >AM</button>
              <button
                type="button"
                className={`${styles.ampmButton} ${time.ampm === 'PM' ? styles.ampmButtonActive : ''}`}
                onClick={() => !birthTimeUnknown && setFormData(prev => ({ ...prev, ampm: 'PM' }))}
                disabled={birthTimeUnknown} aria-pressed={time.ampm === 'PM'}
              >PM</button>
            </div>
            {!birthTimeUnknown && <RowStatus check={timeCheck} />}
          </div>

          <button type="button" className={styles.unknownCard} onClick={() => setBirthTimeUnknown(u => !u)} aria-pressed={birthTimeUnknown}>
            <span className={`${styles.unknownBox} ${birthTimeUnknown ? styles.unknownBoxOn : ''}`} />
            <span>
              <span className={styles.unknownTitle}>BIRTH TIME UNKNOWN</span>
              <span className={styles.unknownDesc}>Noon is assumed. Ascendant, houses, MC and Moon degree become unreliable and the dossier says so. A sign the birth date does not fix (the Moon’s, on many days) is shown as both signs.</span>
            </span>
          </button>
        </div>
      </div>

      {/* PLACE ────────────────────────────────────────── */}
      <div className={`${styles.formRow} ${styles.formRowLast}`}>
        <label className={styles.rowLabel} htmlFor={placeId}>PLACE OF BIRTH</label>
        <div className={styles.placeWrap}>
          <div className={styles.placeField}>
          <input
            id={placeId} type="text" name="location" placeholder="City, country"
            value={formData.location} onChange={handleChange} onKeyDown={handleLocationKeyDown}
            autoComplete="off" role="combobox" aria-expanded={locationSuggestions.length > 0}
            aria-autocomplete="list" aria-controls={listboxId}
            aria-activedescendant={activeSuggestion >= 0 ? `${listboxId}-option-${activeSuggestion}` : undefined}
            className={styles.placeInput}
          />
          <button
            type="button"
            className={styles.searchBtn}
            onClick={() => canSearch && searchLocation(formData.location.trim())}
            disabled={!canSearch || locationLoading}
          >SEARCH</button>
          </div>
          <span className={styles.placeMeta}>{locationLoading ? 'SEARCHING…' : placeMeta}</span>
          {locationSuggestions.length > 0 && (
            <ul id={listboxId} className={styles.suggestionList} role="listbox">
              {locationSuggestions.map((s, i) => (
                <li
                  key={s.display_name} id={`${listboxId}-option-${i}`}
                  className={`${styles.suggestionItem} ${i === activeSuggestion ? styles.suggestionItemActive : ''}`}
                  role="option" aria-selected={i === activeSuggestion}
                  onClick={() => selectLocation(s)} onMouseEnter={() => setActiveSuggestion(i)}
                >
                  <span className={styles.suggestName}>{s.display_name}</span>
                  <span className={styles.suggestCoords}>{parseFloat(s.lat).toFixed(3)} · {parseFloat(s.lon).toFixed(3)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {submitError && (
        <p className={styles.submitError} role="alert">{submitError}</p>
      )}

      {/* FOOTER ───────────────────────────────────────── */}
      <div className={styles.formFooter}>
        <span className={`${styles.formStatus} ${setCount === 3 ? styles.formStatusLive : ''}`}>
          {`// ${setCount === 3 ? '3 OF 3 SET · READY' : `${setCount} OF 3 SET · AWAITING ${missing}`}`}
        </span>
        <button type="submit" className={styles.submitBtn} disabled={loading || !isValid}>
          {loading ? (
            <span className={styles.btnLoading}><span className={styles.btnSpinner} />CASTING</span>
          ) : submitLabel.toUpperCase()}
        </button>
      </div>
    </form>
  )
}
