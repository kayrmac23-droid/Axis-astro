'use client'
import { useState, useRef, useEffect, useId } from 'react'
import styles from './BirthForm.module.css'
import { SUGGEST_MIN_CHARS, SUGGEST_DEBOUNCE_MS } from '@/lib/place-suggest'
import { birthDateProblem, birthTimeProblem, parseBirthDate, parseBirthTime } from '@/lib/birth-form'

interface BirthFormProps {
  onSubmit: (data: Record<string, string>) => void
  loading: boolean
  submitLabel?: string
  /** One row across the page, or stacked in a column. */
  layout?: 'row' | 'stack'
  note?: string
  /** The secondary button, where the page already has a filled one. */
  quiet?: boolean
  /** The details are somebody else's, so the form does not say "my" or "you". */
  theirs?: boolean
}

interface GeoResult {
  display_name: string
  lat: string
  lon: string
}

interface Place { location: string; latitude: string; longitude: string; tzName: string }

/** The UTC offset in force in a zone at a wall-clock time (DST-aware), or null. */
function offsetFor(tzName: string, year: number, month: number, day: number, hour: number, minute: number): string | null {
  try {
    // The year is padded to 4 digits: an early-CE year (50) would otherwise
    // give a non-ISO string and an Invalid Date.
    const p = (n: number, w = 2) => String(n).padStart(w, '0')
    const date = new Date(`${p(year, 4)}-${p(month)}-${p(day)}T${p(hour)}:${p(minute)}:00Z`)
    const zone = new Intl.DateTimeFormat('en-US', { timeZone: tzName, timeZoneName: 'longOffset' })
      .formatToParts(date).find(x => x.type === 'timeZoneName')?.value ?? ''
    if (zone === 'GMT') return '0'
    const m = zone.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/)
    if (m) return String((m[1] === '+' ? 1 : -1) * (parseInt(m[2]) + parseInt(m[3] ?? '0') / 60))
  } catch { /* Intl has no such zone */ }
  return null
}

export default function BirthForm({
  onSubmit, loading, submitLabel = 'Cast both charts', layout = 'stack', note, quiet = false, theirs = false,
}: BirthFormProps) {
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [timeUnknown, setTimeUnknown] = useState(false)
  const [query, setQuery] = useState('')
  const [place, setPlace] = useState<Place | null>(null)
  const [results, setResults] = useState<GeoResult[]>([])
  const [active, setActive] = useState(-1)
  const [searching, setSearching] = useState(false)
  const [searchNote, setSearchNote] = useState('')
  const [error, setError] = useState<{ field: 'date' | 'time' | 'place'; message: string } | null>(null)

  const dateRef = useRef<HTMLInputElement>(null)
  const timeRef = useRef<HTMLInputElement>(null)
  const placeRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const id = useId()
  const listId = `${id}-places`

  const stopLookups = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    abortRef.current?.abort()
  }
  useEffect(() => stopLookups, [])

  const canSearch = query.trim().length > 2 && !place

  // Typing offers suggestions after a pause. Those come from Photon: Nominatim's
  // usage policy forbids autocomplete against its public API, so the full search
  // runs only when the reader asks for it (Enter, the search link, or casting).
  const typePlace = (value: string) => {
    setQuery(value)
    setPlace(null)
    setActive(-1)
    setSearchNote('')
    if (error?.field === 'place') setError(null)
    stopLookups()
    const q = value.trim()
    if (q.length < SUGGEST_MIN_CHARS) { setResults([]); return }
    timerRef.current = setTimeout(async () => {
      const ctl = abortRef.current = new AbortController()
      try {
        const res = await fetch(`/api/geocode?mode=suggest&q=${encodeURIComponent(q)}`, { signal: ctl.signal })
        const data = res.ok ? await res.json() : []
        // Quiet by design: a failed or empty suggestion leaves the full search
        // as the way forward and never raises a notice.
        if (!ctl.signal.aborted) setResults(Array.isArray(data) ? data : [])
      } catch { /* aborted or offline */ }
    }, SUGGEST_DEBOUNCE_MS)
  }

  const search = async () => {
    stopLookups()
    const ctl = abortRef.current = new AbortController()
    setSearching(true)
    setSearchNote('')
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(query.trim())}`, { signal: ctl.signal })
      const data = await res.json()
      // An array on every path, but an intermediary's error page must not
      // crash the list.
      const list: GeoResult[] = Array.isArray(data) ? data : []
      setSearchNote(
        res.status === 429 ? 'The place search is busy. Try again in a moment.'
          : !res.ok ? 'The place search did not work. Try again.'
          : list.length === 0 ? 'No place by that name. Try the nearest larger town.'
          : '',
      )
      setResults(list)
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setResults([])
        setSearchNote('The place search did not work. Try again.')
      }
    } finally {
      setSearching(false)
    }
  }

  const choose = async (r: GeoResult) => {
    stopLookups()
    const location = r.display_name.split(',').slice(0, 2).join(',')
    setQuery(location)
    setResults([])
    setActive(-1)
    if (error?.field === 'place') setError(null)
    let tzName = ''
    try {
      const res = await fetch(`/api/timezone?lat=${r.lat}&lon=${r.lon}`, { signal: AbortSignal.timeout(8000) })
      if (res.ok) tzName = (await res.json()).tzName || ''
    } catch { /* offline: the longitude gives a rough zone below */ }
    setPlace({ location, latitude: r.lat, longitude: r.lon, tzName })
  }

  const placeKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (active >= 0 && results[active]) { e.preventDefault(); void choose(results[active]) }
      else if (canSearch) { e.preventDefault(); void search() }
    } else if (e.key === 'ArrowDown' && results.length) {
      e.preventDefault(); setActive(i => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp' && results.length) {
      e.preventDefault(); setActive(i => Math.max(i - 1, -1))
    } else if (e.key === 'Escape') {
      setResults([]); setActive(-1)
    }
  }

  const fail = (field: 'date' | 'time' | 'place', message: string) => {
    setError({ field, message })
    ;({ date: dateRef, time: timeRef, place: placeRef })[field].current?.focus()
  }

  // The button is always live. Pressing it says what is missing, in words, and
  // goes there.
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    const dateWrong = birthDateProblem(date, dateRef.current?.validity.badInput)
    if (dateWrong) return fail('date', dateWrong)
    const timeWrong = timeUnknown ? null : birthTimeProblem(time, timeRef.current?.validity.badInput)
    if (timeWrong) return fail('time', timeWrong)
    if (!place) {
      if (!query.trim()) return fail('place', `Add the town or city ${theirs ? 'they' : 'you'} were born in.`)
      if (!results.length && canSearch) void search()
      return fail('place', 'Choose the town from the list, so the chart is cast for the right place.')
    }
    setError(null)
    const d = parseBirthDate(date)!
    // Noon stands in for an unknown time, and is always sent with the flag that
    // says so.
    const t = timeUnknown ? { hour: 12, minute: 0 } : parseBirthTime(time)!
    const rough = String(Math.round(parseFloat(place.longitude) / 15))
    onSubmit({
      year: String(d.year), month: String(d.month), day: String(d.day), hour: String(t.hour), minute: String(t.minute),
      ...place,
      timezone: (place.tzName && offsetFor(place.tzName, d.year, d.month, d.day, t.hour, t.minute)) || rough,
      birthTimeUnknown: String(timeUnknown),
    })
  }

  const describe = (field: string) => (error?.field === field ? `${id}-error` : undefined)

  return (
    <form className={`${styles.form} ${layout === 'row' ? styles.row : styles.stack}`} noValidate onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor={`${id}-date`}>Date of birth</label>
        <input
          ref={dateRef} id={`${id}-date`} type="date" name="date" min="0001-01-01" max="9999-12-31" autoComplete="bday"
          value={date} onChange={e => { setDate(e.target.value); if (error?.field === 'date') setError(null) }}
          aria-invalid={error?.field === 'date' || undefined} aria-describedby={describe('date')}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${id}-time`}>Time of birth</label>
        <input
          ref={timeRef} id={`${id}-time`} type="time" name="time" disabled={timeUnknown}
          value={timeUnknown ? '' : time} onChange={e => { setTime(e.target.value); if (error?.field === 'time') setError(null) }}
          aria-invalid={error?.field === 'time' || undefined} aria-describedby={describe('time')}
        />
        <p className={styles.hint}>
          <button type="button" className="ax-link" aria-pressed={timeUnknown} onClick={() => { setTimeUnknown(u => !u); if (error?.field === 'time') setError(null) }}>
            {timeUnknown ? `I know ${theirs ? 'their' : 'my'} time` : `I don’t know ${theirs ? 'their' : 'my'} time`}
          </button>
        </p>
      </div>

      <div className={`${styles.field} ${styles.place}`}>
        <label htmlFor={`${id}-place`}>Place of birth</label>
        <div className={styles.lookup}>
          <input
            ref={placeRef} id={`${id}-place`} type="text" name="place" placeholder="Town or city" autoComplete="off"
            value={query} onChange={e => typePlace(e.target.value)} onKeyDown={placeKey}
            role="combobox" aria-expanded={results.length > 0} aria-autocomplete="list" aria-controls={listId}
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            aria-invalid={error?.field === 'place' || undefined} aria-describedby={describe('place')}
          />
          {results.length > 0 && (
            <ul id={listId} className={styles.places} role="listbox" aria-label="Places">
              {results.map((r, i) => (
                <li
                  key={`${r.display_name}-${r.lat}`} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  // The field keeps focus, so the list is still there for the click.
                  onMouseDown={e => e.preventDefault()} onClick={() => void choose(r)}
                >{r.display_name}</li>
              ))}
            </ul>
          )}
        </div>
        <p className={styles.hint} role="status">
          {searching ? 'Searching…'
            : searchNote ? searchNote
            : canSearch && !results.length ? <button type="button" className="ax-link" onClick={() => void search()}>Search every place by this name</button>
            : timeUnknown ? 'Without a time there is no rising sign, no houses and no current chapter, and the reading says so.'
            : ''}
        </p>
      </div>

      <div className={styles.go}>
        <button type="submit" className={`${styles.submit} ${quiet ? styles.submitQuiet : ''}`} disabled={loading}>
          {loading ? 'Casting…' : submitLabel}
        </button>
        {note && <p className={styles.hint}>{note}</p>}
      </div>

      <p id={`${id}-error`} className={styles.error} role="alert">{error?.message ?? ''}</p>
    </form>
  )
}
