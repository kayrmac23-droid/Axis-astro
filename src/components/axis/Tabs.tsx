'use client'
// The reading's tabs. Every tab that has been opened stays in the page, hidden,
// so nothing is fetched twice and SAVE AS PDF carries all of it.
import Link from 'next/link'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import styles from './axis.module.css'

export interface Tab<K extends string> { key: K; name: string }

interface Props<K extends string> {
  tabs: readonly Tab<K>[]
  current: K
  onPick: (k: K) => void
  label: string
  /** Pages of their own, after the tabs. */
  links?: readonly { href: string; name: string }[]
}

export const tabId = (k: string) => `tab-${k}`
export const panelId = (k: string) => `panel-${k}`

export default function Tabs<K extends string>({ tabs, current, onPick, label, links = [] }: Props<K>) {
  const list = useRef<HTMLDivElement>(null)
  // On a phone the row is wider than the screen: keep the open tab in it.
  useEffect(() => { document.getElementById(tabId(current))?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [current])
  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = tabs[(tabs.findIndex(t => t.key === current) + step + tabs.length) % tabs.length].key
    onPick(next)
    list.current?.querySelector<HTMLElement>(`#${tabId(next)}`)?.focus()
  }
  return (
    <div className={styles.tabs}>
      <div role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown} style={{ display: 'contents' }}>
        {tabs.map(t => (
          <button
            key={t.key} type="button" role="tab" id={tabId(t.key)} aria-controls={panelId(t.key)}
            aria-selected={current === t.key} tabIndex={current === t.key ? 0 : -1} onClick={() => onPick(t.key)}
          >{t.name}</button>
        ))}
      </div>
      {links.map(l => <Link key={l.href} href={l.href}>{l.name}</Link>)}
    </div>
  )
}
