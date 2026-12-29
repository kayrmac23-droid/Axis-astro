import styles from './Starfield.module.css'

// The night behind every page: sparse, still, and low in contrast so nothing
// competes with the text or the wheel (DESIGN.md: Background atmosphere). A
// fixed seed, so the server and the client draw the same sky.
const STARS = (() => {
  let s = 7
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  return Array.from({ length: 130 }, () => ({
    cx: Math.round(rnd() * 1920),
    cy: Math.round(rnd() * 1080),
    r: +(0.4 + rnd() ** 3 * 0.9).toFixed(2),
    opacity: +(0.1 + rnd() * 0.32).toFixed(2),
  }))
})()

export default function Starfield() {
  return (
    <svg className={styles.field} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {STARS.map((st, i) => <circle key={i} {...st} fill="#DCDDE8" />)}
    </svg>
  )
}
