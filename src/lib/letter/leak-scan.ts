// lib/letter/leak-scan.ts
//
// The letter's working-leak scan (DOCTRINE: NO SHOWN WORKING). One
// implementation serves both pipelines: the patterns live in reading-rule-scan.ts,
// where the section pipeline already reports them as soft findings, and the
// letter imports them from here so it never grows a second copy that drifts.
//
// What it catches, each scoped to the construction and never the bare word:
//   aspect-motion    applying / separating, in a sentence that names an aspect
//   orb-class        "a close square", "at a moderate orb", "exact in orb",
//                    "close and applying", "wide" before an aspect noun
//   orb-figure       "within two degrees", "within 2°", "a 3° orb", "two-degree orb"
//   house-gloss      "the house of …", "your tenth house of …", "your tenth house, of …"
//   rulership-list   "rules your … and your …"
//   presided-over    "presided over by"
//   nakshatra-aside  a nakshatra's lord or deity hung on its name
//   reason-sentence  a sentence opening "That's because", "That comes from", "That's why"
//   lordship-opener  a sentence opening "<Planet> rules your"
export { detectWorkingLeaks } from '@/lib/reading-rule-scan'
export type { WorkingLeak, WorkingLeakPattern } from '@/lib/reading-rule-scan'
