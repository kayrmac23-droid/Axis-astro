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
  /** Outline the submit button where the page's one filled button is another. */
  quiet?: boolean
}

interface GeoResult {
  display_name: string
  lat: string
  lon: string
}

// Under a row: what is wrong, in words. Announced, so a reader who cannot see it
// still hears why the button never opens.
function Problem({ check }: { check: FieldCheck }) {
  return <p className={styles.problem} role="status">{check.state === 'invalid' ? check.note : ''}</p>
}

export default function BirthForm({ onSubmit, loading, submitLabel = 'Cast your chart', quiet = false }: BirthFormProps) {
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
  // Shown under the place field when a search returns nothing usable.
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
      // its public API, so the full search still runs only on Enter or Search.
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
    } catch { /* aborted or offline — the Search button still works */ }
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
        res.status === 429 ? 'The place search is busy. Try again in a moment.'
          : !res.ok ? 'The place search did not answer. Try again.'
          : Array.isArray(data) && data.length === 0 ? 'No place found. Try the nearest larger town.'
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
      setSubmitError('Choose your birthplace from the list.')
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
  const isValid = dateOk && timeOk && placeOk
  const missing = [
    !dateOk && 'the date',
    !timeOk && (timeCheck.note === CHOOSE_HALF_DAY ? 'am or pm' : 'the time'),
    !placeOk && 'the place',
  ].filter(Boolean) as string[]
  const placeNote = locationLoading ? 'Searching for that place.'
    : placeOk ? `${parseFloat(formData.latitude).toFixed(2)}, ${parseFloat(formData.longitude).toFixed(2)}${formData.tzName ? `, ${formData.tzName.replaceAll('_', ' ')} time` : ''}`
    : searchNotice || (!formData.location ? 'Start typing and choose from the list.'
      : locationSuggestions.length ? 'Choose your birthplace from the list.'
      : 'Keep typing, or press Search.')

  const number = (name: 'day' | 'month' | 'year' | 'hour' | 'minute', label: string, max: number) => (
    <label className={styles.number} data-wide={max > 2 || undefined}>
      <span>{label}</span>
      <input
        type="text" inputMode="numeric" name={name} maxLength={max} autoComplete="off"
        value={name === 'hour' || name === 'minute' ? time[name] : formData[name]}
        onChange={handleChange} className={styles.input}
        disabled={birthTimeUnknown && (name === 'hour' || name === 'minute')}
        required={!(birthTimeUnknown && (name === 'hour' || name === 'minute'))}
      />
    </label>
  )

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <fieldset className={styles.row}>
        <legend>Date of birth</legend>
        <div className={styles.fields}>
          {number('day', 'Day', 2)}
          {number('month', 'Month', 2)}
          {number('year', 'Year', 4)}
        </div>
        <Problem check={dateCheck} />
      </fieldset>

      <fieldset className={styles.row}>
        <legend>Time of birth</legend>
        <div className={styles.fields} data-off={birthTimeUnknown}>
          {number('hour', 'Hour', 2)}
          {number('minute', 'Minute', 2)}
          <div className={styles.halves} role="group" aria-label="am or pm">
            {(['AM', 'PM'] as const).map(half => (
              <button
                key={half} type="button" className={styles.half}
                onClick={() => setFormData(prev => ({ ...prev, ampm: half }))}
                disabled={birthTimeUnknown} aria-pressed={time.ampm === half}
              >{half.toLowerCase()}</button>
            ))}
          </div>
        </div>
        {!birthTimeUnknown && <Problem check={timeCheck} />}
        <label className={styles.unknown}>
          <input type="checkbox" checked={birthTimeUnknown} onChange={e => setBirthTimeUnknown(e.target.checked)} />
          <span>
            I don&rsquo;t know the birth time
            <small>
              The charts are then cast without the Ascendant, the Midheaven or the houses. If a planet changed
              sign that day, as the Moon often does, both signs are shown.
            </small>
          </span>
        </label>
      </fieldset>

      <div className={styles.row}>
        <label className={styles.legend} htmlFor={placeId}>Place of birth</label>
        <div className={styles.place}>
          <input
            id={placeId} type="text" name="location" placeholder="City, country"
            value={formData.location} onChange={handleChange} onKeyDown={handleLocationKeyDown}
            autoComplete="off" role="combobox" aria-expanded={locationSuggestions.length > 0}
            aria-autocomplete="list" aria-controls={listboxId}
            aria-activedescendant={activeSuggestion >= 0 ? `${listboxId}-option-${activeSuggestion}` : undefined}
            className={styles.input}
          />
          <button
            type="button"
            className={styles.search}
            onClick={() => canSearch && searchLocation(formData.location.trim())}
            disabled={!canSearch || locationLoading}
          >Search</button>
          {locationSuggestions.length > 0 && (
            <ul id={listboxId} className={styles.suggestions} role="listbox">
              {locationSuggestions.map((sug, i) => (
                <li
                  key={sug.display_name} id={`${listboxId}-option-${i}`}
                  className={styles.suggestion}
                  role="option" aria-selected={i === activeSuggestion}
                  onClick={() => selectLocation(sug)} onMouseEnter={() => setActiveSuggestion(i)}
                >{sug.display_name}</li>
              ))}
            </ul>
          )}
        </div>
        <p className={styles.note} role="status">{placeNote}</p>
      </div>

      {submitError && <p className={styles.problem} role="alert">{submitError}</p>}

      <div className={styles.submitRow}>
        <button type="submit" className={quiet ? styles.submitQuiet : styles.submit} disabled={loading || !isValid}>{submitLabel}</button>
        <p className={styles.note}>
          {missing.length > 0 && `Still needed: ${missing.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`}
        </p>
      </div>
    </form>
  )
}
