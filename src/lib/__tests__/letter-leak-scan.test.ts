// The letter's working-leak scan (DOCTRINE: NO SHOWN WORKING). One failing and
// one passing example per pattern Prompt 6 names. The passing examples are the
// false-positive controls: each uses the same words in ordinary prose, because a
// scan that fires on ordinary English teaches whoever reads it to stop trusting it.
import { describe, it, expect } from 'vitest'
import { detectWorkingLeaks, type WorkingLeakPattern } from '@/lib/letter/leak-scan'
import { detectWorkingLeaks as ruleScanLeaks } from '@/lib/reading-rule-scan'

const patterns = (text: string): WorkingLeakPattern[] => detectWorkingLeaks(text).map(l => l.pattern)

describe('letter leak scan is the rule scan, not a copy', () => {
  it('re-exports the one implementation', () => {
    expect(detectWorkingLeaks).toBe(ruleScanLeaks)
  })
})

describe('detectWorkingLeaks — every form of shown working Prompt 6 lists', () => {
  const cases: { name: string; pattern: WorkingLeakPattern; fails: string; passes: string }[] = [
    {
      name: 'applying / separating',
      pattern: 'aspect-motion',
      fails:  'Saturn makes a sextile to your Mercury that is separating, so the structure is already behind you.',
      passes: 'You keep applying for the post you were made for, and separating work from rest is the hard part.',
    },
    {
      name: 'orb class: "close and applying"',
      pattern: 'orb-class',
      fails:  'The sextile from Saturn is close and applying, and you find your footing late.',
      passes: 'You stay close and keep applying yourself to the work long after the room has emptied.',
    },
    {
      name: 'orb class: "at a moderate orb"',
      pattern: 'orb-class',
      fails:  'Your Sun meets Neptune at a moderate orb, and you blur at the edges.',
      passes: 'You take a moderate view of praise and keep your own count of what you have done.',
    },
    {
      name: 'orb class: "exact in orb"',
      pattern: 'orb-class',
      fails:  'The trine to Pluto is exact in orb, and you keep what you start.',
      passes: 'You give an exact account of what you saw, in order, and you leave nothing out.',
    },
    {
      name: 'orb class: "wide" before an aspect',
      pattern: 'orb-class',
      fails:  'A wide square from Mars leaves you restless at work.',
      passes: 'You keep a wide circle and a square table, and the two rarely meet.',
    },
    {
      name: 'orb figure: degrees followed by "orb"',
      pattern: 'orb-figure',
      fails:  'The Moon opposes Neptune with a 1.4° orb, and you take on the weather of every room.',
      passes: 'Your Moon sits at 20° Cancer, and you take on the weather of every room.',
    },
    {
      name: 'orb figure: spelled-out degrees followed by "orb"',
      pattern: 'orb-figure',
      fails:  'A two-degree orb ties your Moon to Uranus, and you leave before you are left.',
      passes: 'Two degrees of warmth in a reply are enough for you to stay the evening.',
    },
    {
      name: 'orb figure: "within N degrees"',
      pattern: 'orb-figure',
      fails:  'Jupiter meets Rahu within two degrees, and your hopes run ahead of your proof.',
      passes: 'Your Mars stands at 19 degrees of Aquarius, and you argue for the group before yourself.',
    },
    {
      name: 'orb figure: "within N°"',
      pattern: 'orb-figure',
      fails:  'The Sun is within 1° of a trine to Pluto, and you hold on.',
      passes: 'The Sun is at 23° Pisces, and you hold on to what you love.',
    },
    {
      name: 'house gloss: "the house of"',
      pattern: 'house-gloss',
      fails:  'Mercury sits in the house of secrets, so you think in private.',
      passes: 'You think in private, in a house of your own making, and you arrive with the answer built.',
    },
    {
      name: 'house gloss: "your <ordinal> house, of …"',
      pattern: 'house-gloss',
      fails:  'Mars stands in your tenth house, of career and public standing, and you push first.',
      passes: 'Mars stands in your tenth house, and you are the one who pushes first when a project stalls.',
    },
    {
      name: 'rulership list: "rules your … and your …"',
      pattern: 'rulership-list',
      fails:  'Mercury rules your speech and your daily work, and it sits in the twelfth.',
      passes: 'Your daily work happens in private, because Mercury rules your third house from the twelfth, and your notes stay unread.',
    },
    {
      name: '"presided over by"',
      pattern: 'presided-over',
      fails:  'Your Moon is in a nakshatra presided over by Aditi, and you come back to what you lost.',
      passes: 'Your Moon is in Aditi’s nakshatra, the mother who gives back what was lost, and you come back to it.',
    },
    {
      name: 'reason sentence: "That\'s because"',
      pattern: 'reason-sentence',
      fails:  'You arrive with the answer already built. That\'s because Mercury sits in the twelfth.',
      passes: 'You arrive with the answer already built, because Mercury sits in the twelfth, and that is the habit people meet.',
    },
    {
      name: 'reason sentence: "That comes from"',
      pattern: 'reason-sentence',
      fails:  'You keep the house open to anyone who knocks. That comes from the Moon in Cancer.',
      passes: 'You keep the house open to anyone who knocks, and that openness comes from the Moon in Cancer.',
    },
    {
      name: 'reason sentence: "That\'s why"',
      pattern: 'reason-sentence',
      fails:  'Saturn holds its own sign in your tenth. That\'s why you outlast every manager you work for.',
      passes: 'You outlast every manager you work for, and that is why the work keeps coming back to you.',
    },
  ]

  for (const c of cases) {
    it(`${c.name}: catches the form`, () => {
      expect(patterns(c.fails)).toContain(c.pattern)
    })
    it(`${c.name}: stays silent on ordinary prose`, () => {
      expect(patterns(c.passes)).toEqual([])
    })
  }

  it('reports a class-and-motion pair once, not twice, when the aspect noun follows it', () => {
    expect(patterns('A close and applying square from Saturn slows you.').sort()).toEqual(['aspect-motion', 'orb-class'])
  })

  it('reports "presided over by" once when it hangs on a nakshatra name', () => {
    expect(patterns('Your Moon in Punarvasu, presided over by Aditi, brings you home.')).toEqual(['nakshatra-aside'])
  })
})
