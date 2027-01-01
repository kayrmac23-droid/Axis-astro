// lib/interpretation-engine.ts
// Structured astrological reasoning layer for AXIS
//
// Architecture: sits between astro-calc.ts (raw positions) and the Claude prompt.
// Derives first-principles facts (dignity, house environment, dispositor chain,
// aspects with applying/separating, contradictions, dasha, yogas) and formats them
// as a structured context block injected into every /api/reading request.
//
// To extend: add entries to the knowledge constants below.
// The engine functions are data-driven — additions propagate automatically.

import { ChartData, DualChartData, PlanetPosition } from './astro-calc'
import { birthToUtcMs } from './tz'
import { fmtDeg } from './format-degree'
import { uncertainSigns, formatSignUncertainBlock } from './sign-range'
import { GRAHAS, OUTER_PLANETS, NATURAL_RELATIONS, VEDIC_EXALTATION, VEDIC_DEBILITATION, MOOLATRIKONA, jyotishStatusShort } from './jyotish-status'

// ── PLANET KNOWLEDGE ─────────────────────────────────────────────────────────

const PLANET_CORE: Record<string, {
  coreFunction: string
  drives: string
  gift: string
  shadow: string
}> = {
  Sun: {
    coreFunction: 'identity, will, vitality, ego, the conscious self, authority',
    drives: 'need to matter, to be recognized as significant, to express the essential self',
    gift: 'a steady centre to act from; warmth and vitality given freely to what it has committed to; the capacity to be oneself without performing it',
    shadow: 'pride, need for constant validation, inability to admit weakness or need'
  },
  Moon: {
    coreFunction: 'emotional instinct, subconscious habit, security needs, the mother, memory',
    drives: 'need for emotional safety, belonging, and nurturing connection',
    gift: 'attunement that registers what a situation needs before anything is said; the capacity to settle and to give shelter; an emotional memory that keeps faith with what it loves',
    shadow: 'emotional reactivity, clinging to the past, moodiness, irrational fear'
  },
  Mercury: {
    coreFunction: 'mind, communication, perception, reasoning, information processing',
    drives: 'need to understand, to exchange ideas, to make connections between concepts',
    gift: 'quickness that links ideas usually kept apart; clarity that makes the complicated usable; curiosity that stays with a question until it is understood',
    shadow: 'over-analysis, anxiety, scattered thinking, using intellect to avoid feeling'
  },
  Venus: {
    coreFunction: 'love, beauty, pleasure, values, attraction, harmony, relationship',
    drives: 'need for connection, beauty, sensory pleasure, and relational harmony',
    gift: 'the capacity to draw what it values close; warmth offered with discernment; a sure eye for what is worth keeping and a talent for pleasure',
    shadow: 'vanity, dependency, prioritizing harmony over truth, inability to be alone'
  },
  Mars: {
    coreFunction: 'assertion, desire, drive, anger, courage, conflict, sexual energy',
    drives: 'need to act, to assert, to pursue desire, to overcome obstacles',
    gift: 'the courage to act while the outcome is still uncertain; energy that starts things and sees them through; a protective drive that goes to the wall for what and whom it loves',
    shadow: 'aggression, impulsivity, combativeness, inability to modulate anger'
  },
  Jupiter: {
    coreFunction: 'expansion, wisdom, philosophy, faith, abundance, growth, meaning',
    drives: 'need for meaning, growth, and connection to something larger than self',
    gift: 'generosity of spirit and an eye for the larger picture; faith that holds when evidence is thin; the instinct to grow and to leave room for growth around it',
    shadow: 'excess, overconfidence, grandiosity, laziness through over-abundance'
  },
  Saturn: {
    coreFunction: 'structure, discipline, limitation, time, karma, responsibility, mastery',
    drives: 'need for security through earned achievement and demonstrated competence',
    gift: 'the capacity to build what lasts; reliability that holds under load; mastery earned slowly into authority that cannot be bluffed',
    shadow: 'rigidity, chronic fear, self-limitation, emotional contraction, depression'
  },
  Uranus: {
    coreFunction: 'disruption, innovation, liberation, rebellion, sudden change, awakening',
    drives: 'need for radical freedom, authenticity, liberation from conventional constraint',
    gift: 'originality that sees past the given; the nerve to differ without apology; a readiness to question assumptions long left unexamined',
    shadow: 'chaos, instability, willful contrarianism, inability to commit'
  },
  Neptune: {
    coreFunction: 'dissolution, spirituality, imagination, compassion, illusion, transcendence',
    drives: 'need to transcend ego boundaries, to merge with something infinite',
    gift: 'compassion that reaches its object; imaginative and creative attunement; the capacity to sense what goes unspoken and to give it form',
    shadow: 'delusion, escapism, addiction, victim patterns, losing self in others'
  },
  Pluto: {
    coreFunction: 'transformation, power, depth, destruction and rebirth, the unconscious',
    drives: 'need for total transformation, power, and truth at any cost',
    gift: 'depth that does not flinch from what is there; the power to regenerate after loss; the capacity to transform oneself and to stay present through an undoing',
    shadow: 'obsession, control, destructive rage, psychological manipulation'
  },
  Rahu: {
    coreFunction: 'desire, obsession, appetite for the unfamiliar, the direction of growth, ambition',
    drives: 'hunger for the sign/house qualities — the territory this person is reaching into and learning, often awkwardly at first',
    gift: 'appetite that drives growth into unfamiliar territory; the nerve to want openly and to reach beyond what was inherited',
    shadow: 'insatiable craving, illusion, overreach, inflation in pursuit of the new'
  },
  Ketu: {
    coreFunction: 'release, detachment, inherited competence, letting go, loosening of ego',
    drives: 'release — moving away from the sign/house qualities that have been over-developed and leaned on by default',
    gift: 'competence so practised it needs no proving; the capacity to let go cleanly and to see what is not needed',
    shadow: 'disconnection, inability to fully engage, self-undoing through detachment'
  }
}

// ── SIGN KNOWLEDGE ───────────────────────────────────────────────────────────

const SIGN_DATA: Record<string, {
  element: string
  modality: string
  ruler: string
  coreNeed: string
  modifies: string
  keywords: string[]
}> = {
  Aries: {
    element: 'Fire', modality: 'Cardinal', ruler: 'Mars',
    coreNeed: 'assertion through initiation and action',
    modifies: 'makes the planet direct, urgent, impulsive, independently motivated — drives toward initiation over completion; asserts before reflecting',
    keywords: ['initiation', 'assertion', 'urgency', 'courage', 'independence', 'directness']
  },
  Taurus: {
    element: 'Earth', modality: 'Fixed', ruler: 'Venus',
    coreNeed: 'security through stability and sensory grounding',
    modifies: 'makes the planet patient, persistent, comfort-seeking, resistant to change — drives toward consolidation and material/sensory security over adaptation',
    keywords: ['stability', 'persistence', 'sensory', 'loyalty', 'endurance', 'possessiveness']
  },
  Gemini: {
    element: 'Air', modality: 'Mutable', ruler: 'Mercury',
    coreNeed: 'stimulation through variety, information, and mental exchange',
    modifies: 'makes the planet curious, adaptable, dual-natured, verbally expressive — drives toward mental variety over sustained emotional depth',
    keywords: ['curiosity', 'adaptability', 'communication', 'duality', 'wit', 'versatility']
  },
  Cancer: {
    element: 'Water', modality: 'Cardinal', ruler: 'Moon',
    coreNeed: 'emotional safety through belonging and intimate connection',
    modifies: 'makes the planet emotionally sensitive, protective, deeply attachment-oriented — drives toward nurturing and defending close bonds; adds strong instinct to withdraw under threat',
    keywords: ['nurturing', 'protection', 'attachment', 'emotional depth', 'memory', 'home']
  },
  Leo: {
    element: 'Fire', modality: 'Fixed', ruler: 'Sun',
    coreNeed: 'to matter — to be genuinely significant to those chosen',
    modifies: 'makes the planet proud, loyal, warmly expressive, recognition-seeking — drives toward self-expression and the need to be seen as significant by those it has chosen; pride activates as armour under rejection',
    keywords: ['recognition', 'loyalty', 'pride', 'generosity', 'self-expression', 'warmth']
  },
  Virgo: {
    element: 'Earth', modality: 'Mutable', ruler: 'Mercury',
    coreNeed: 'usefulness through precision and service',
    modifies: 'makes the planet analytical, self-critical, service-oriented, precise — drives toward perfection and practical utility; the critical eye turns inward before outward',
    keywords: ['precision', 'service', 'analysis', 'improvement', 'health', 'discernment']
  },
  Libra: {
    element: 'Air', modality: 'Cardinal', ruler: 'Venus',
    coreNeed: 'harmony through relationship and balance',
    modifies: 'makes the planet relational, diplomatic, harmony-seeking — direct assertion must pass through relational calculation and the need to preserve balance; can produce decision paralysis and indirect expression of needs',
    keywords: ['balance', 'harmony', 'diplomacy', 'fairness', 'aesthetics', 'relationship']
  },
  Scorpio: {
    element: 'Water', modality: 'Fixed', ruler: 'Mars/Pluto',
    coreNeed: 'transformation through total depth and merger',
    modifies: 'makes the planet intense, probing, secretive, all-or-nothing — drives toward psychological depth, hidden power, and total commitment or total withdrawal; does not release easily',
    keywords: ['depth', 'intensity', 'transformation', 'secrecy', 'power', 'merger', 'loyalty']
  },
  Sagittarius: {
    element: 'Fire', modality: 'Mutable', ruler: 'Jupiter',
    coreNeed: 'freedom through meaning and expansion',
    modifies: 'makes the planet expansive, optimistic, freedom-seeking — drives toward broad horizons and philosophical understanding; exits when emotional weight becomes too heavy; needs room to range',
    keywords: ['freedom', 'expansion', 'philosophy', 'optimism', 'adventure', 'meaning']
  },
  Capricorn: {
    element: 'Earth', modality: 'Cardinal', ruler: 'Saturn',
    coreNeed: 'mastery through achievement and earned respect',
    modifies: 'makes the planet disciplined, ambitious, pragmatic, emotionally controlled — drives toward tangible achievement; emotional expression is deferred in favour of function and appearances',
    keywords: ['discipline', 'ambition', 'responsibility', 'mastery', 'pragmatism', 'control']
  },
  Aquarius: {
    element: 'Air', modality: 'Fixed', ruler: 'Saturn/Uranus',
    coreNeed: 'to be uniquely themselves while belonging to something larger',
    modifies: 'makes the planet idealistic, independently-minded, collectively-oriented — drives toward intellectual and humanitarian expression at the expense of personal intimate warmth; detaches when pressured toward convention',
    keywords: ['independence', 'originality', 'humanitarianism', 'detachment', 'intellect', 'rebellion']
  },
  Pisces: {
    element: 'Water', modality: 'Mutable', ruler: 'Jupiter/Neptune',
    coreNeed: 'union through dissolution — permeable boundaries between self and other',
    modifies: 'makes the planet diffuse, empathic, spiritually oriented, boundary-dissolving — drives toward compassion and imagination but undermines clear definition, direct assertion, and self-maintenance',
    keywords: ['empathy', 'dissolution', 'spirituality', 'imagination', 'compassion', 'surrender']
  }
}

// ── HOUSE KNOWLEDGE ──────────────────────────────────────────────────────────

const HOUSE_DATA: Record<number, {
  domain: string
  modifies: string
}> = {
  1: {
    domain: 'self, body, persona, first impressions, instinctive approach',
    modifies: 'makes the planet visible and instinctive — it becomes part of how the person leads with themselves; others feel it immediately; the person often identifies with it as core self'
  },
  2: {
    domain: 'self-worth, material resources, values, the relationship between worth and security',
    modifies: 'ties the planet\'s domain to self-worth and security — the person\'s sense of their own value is routed through whatever this planet represents; struggles here become struggles with worthiness'
  },
  3: {
    domain: 'communication, daily mind, siblings, immediate environment, learning',
    modifies: 'makes the planet express through communication, thinking, and daily exchange — it shapes the texture of ordinary mental life and how this person speaks and processes information'
  },
  4: {
    domain: 'private self, emotional foundations, home, roots, inner world',
    modifies: 'privatizes the planet\'s energy entirely — whatever this planet represents turns inward toward home, intimate bonds, and emotional foundations; it does not operate through public presence or social performance'
  },
  5: {
    domain: 'creativity, romance, pleasure, self-expression, play, children',
    modifies: 'makes the planet playful, expressive, romantic — it operates through spontaneous self-expression, creative output, and the experience of joy; wants to be enjoyed rather than disciplined'
  },
  6: {
    domain: 'work, health, routine, service, the body in daily function',
    modifies: 'makes the planet express through work, discipline, and practical service — the function is channelled into daily maintenance and bodily health; can produce anxiety through over-focus on imperfection'
  },
  7: {
    domain: 'one-on-one partnership, the other, open opposition',
    modifies: 'routes the planet\'s energy through close relationship — the person may project these qualities onto partners or attract them in others rather than owning them directly; relational patterns here tend to repeat across significant partnerships'
  },
  8: {
    domain: 'transformation, shared resources, depth, sexuality, psychological intensity, power, what is hidden',
    modifies: 'drives the planet\'s energy into deep, hidden, psychologically intense territory — it operates through intimacy, shared power, crisis, and what cannot be easily spoken; attachments formed here run deep and do not release cleanly'
  },
  9: {
    domain: 'philosophy, meaning, higher education, travel, belief systems, expansion',
    modifies: 'makes the planet expansive and meaning-oriented — it reaches outward toward something larger than personal circumstance; operates through ideological or spiritual exploration and the search for a coherent worldview'
  },
  10: {
    domain: 'career, public reputation, vocation, legacy, authority',
    modifies: 'makes the planet operate publicly — career, achievement, and how the person wants to be known are coloured by this planet\'s function and challenges; visible to the world in a way that other houses are not'
  },
  11: {
    domain: 'community, collective, friends, hopes, the future, shared purpose',
    modifies: 'routes the planet\'s energy through groups, networks, and collective purpose — the function expresses best within a community or movement; individual expression becomes secondary to shared vision'
  },
  12: {
    domain: 'hidden self, solitude, the unconscious, spirituality, what is invisible even to the person',
    modifies: 'submerges the planet\'s energy below conscious awareness — it may be hard to access directly and often expresses through isolation, spiritual practice, dreams, or crises that seem to come from nowhere; both gift and blind spot through what is unseen'
  }
}

// ── ESSENTIAL DIGNITIES ──────────────────────────────────────────────────────

// Western essential dignity — the seven traditional planets only. The nodes are
// not bodies and Western tradition assigns them no domicile or detriment; the
// table used to give Rahu/Ketu invented ones, so a Tropical Rahu could be read as
// "in detriment" and a node's dignity could score as a cross-system divergence.
// The Sidereal frame says so explicitly (jyotishSignStatus: contested, not scored).
const DIGNITIES: Record<string, {
  domicile: string[]
  exaltation: string
  detriment: string[]
  fall: string
}> = {
  Sun:     { domicile: ['Leo'],              exaltation: 'Aries',       detriment: ['Aquarius'],              fall: 'Libra'      },
  Moon:    { domicile: ['Cancer'],           exaltation: 'Taurus',      detriment: ['Capricorn'],             fall: 'Scorpio'    },
  Mercury: { domicile: ['Gemini', 'Virgo'],  exaltation: 'Virgo',       detriment: ['Sagittarius', 'Pisces'], fall: 'Pisces'     },
  Venus:   { domicile: ['Taurus', 'Libra'],  exaltation: 'Pisces',      detriment: ['Aries', 'Scorpio'],      fall: 'Virgo'      },
  Mars:    { domicile: ['Aries', 'Scorpio'], exaltation: 'Capricorn',   detriment: ['Taurus', 'Libra'],       fall: 'Cancer'     },
  Jupiter: { domicile: ['Sagittarius', 'Pisces'], exaltation: 'Cancer', detriment: ['Gemini', 'Virgo'],       fall: 'Capricorn'  },
  Saturn:  { domicile: ['Capricorn', 'Aquarius'], exaltation: 'Libra',  detriment: ['Cancer', 'Leo'],         fall: 'Aries'      },
}

// ── RULERSHIPS ───────────────────────────────────────────────────────────────

// Traditional (Western) — used for tropical dispositor chains
const SIGN_RULERS_TRADITIONAL: Record<string, string> = {
  Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon',
  Leo: 'Sun', Virgo: 'Mercury', Libra: 'Venus', Scorpio: 'Mars',
  Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Saturn', Pisces: 'Jupiter'
}

// Vedic — no outer planets; identical to traditional in this case
const SIGN_RULERS_VEDIC: Record<string, string> = { ...SIGN_RULERS_TRADITIONAL }

// ── NAKSHATRA KNOWLEDGE ──────────────────────────────────────────────────────

const NAKSHATRA_DATA: Record<string, {
  ruler: string
  deity: string
  theme: string
  psychologicalQuality: string
}> = {
  'Ashwini':          { ruler: 'Ketu',    deity: 'Ashwini Kumaras (divine physicians)',  theme: 'initiation, healing, swift beginnings',             psychologicalQuality: 'urgent forward movement; healing impulse; eagerness that precedes full awareness' },
  'Bharani':          { ruler: 'Venus',   deity: 'Yama (god of death and dharma)',        theme: 'bearing, creation and destruction, moral weight',   psychologicalQuality: 'capacity to hold intense experience — creation and destruction simultaneously; deep accountability' },
  'Krittika':         { ruler: 'Sun',     deity: 'Agni (fire god)',                       theme: 'purification, cutting away, clarity',               psychologicalQuality: 'razor-sharp discernment; capacity to cut through what is false; heat that purifies or burns' },
  'Rohini':           { ruler: 'Moon',    deity: 'Brahma (creator)',                      theme: 'growth, fertility, beauty, attachment',             psychologicalQuality: 'deep sensory and aesthetic richness; intense attachment to the beautiful; creative fertility' },
  'Mrigashira':       { ruler: 'Mars',    deity: 'Soma (moon god)',                       theme: 'seeking, gentle exploration, searching',            psychologicalQuality: 'perpetual searching quality — alert, curious, never quite arrived; gentleness combined with restlessness' },
  'Ardra':            { ruler: 'Rahu',    deity: 'Rudra (storm god)',                     theme: 'tempest, destruction making way for renewal',       psychologicalQuality: 'raw emotional intensity; grief that transforms; the storm that clears what was stagnant' },
  'Punarvasu':        { ruler: 'Jupiter', deity: 'Aditi (mother of gods, infinite)',      theme: 'return, renewal, restoration, optimism',            psychologicalQuality: 'capacity to return to essential self after being lost; optimism as a deep structural feature' },
  'Pushya':           { ruler: 'Saturn',  deity: 'Brihaspati (divine teacher)',           theme: 'nourishment, spiritual sustenance, steady care',    psychologicalQuality: 'deep nurturing instinct; capacity to sustain others across time; spiritual nourishment given reliably' },
  'Ashlesha':         { ruler: 'Mercury', deity: 'Nagas (serpent gods)',                  theme: 'coiling, penetrating insight, kundalini',           psychologicalQuality: 'penetrating psychological intelligence; capacity to see beneath surfaces; can heal or poison' },
  'Magha':            { ruler: 'Ketu',    deity: 'Pitrs (ancestors)',                     theme: 'ancestral power, throne, lineage, authority',       psychologicalQuality: 'connection to ancestral legacy; natural authority; pride in lineage and inheritance' },
  'Purva Phalguni':   { ruler: 'Venus',   deity: 'Bhaga (god of pleasure)',               theme: 'rest, pleasure, creativity, relational delight',    psychologicalQuality: 'deep capacity for pleasure and creative enjoyment; relational warmth; the delight of being alive' },
  'Uttara Phalguni':  { ruler: 'Sun',     deity: 'Aryaman (patron of covenant)',          theme: 'sustained partnership, covenant, reliability',      psychologicalQuality: 'reliability in partnership; capacity to honor long-term commitments; fair dealing' },
  'Hasta':            { ruler: 'Moon',    deity: 'Savitar (solar deity of skill)',        theme: 'skill, craftsmanship, precise dexterity',           psychologicalQuality: 'precise practical intelligence; capacity to manifest ideas in material form with exactness' },
  'Chitra':           { ruler: 'Mars',    deity: 'Vishvakarma (divine architect)',        theme: 'beauty, luminous form, creation',                   psychologicalQuality: 'strong aesthetic drive; need to create beautiful, meaningful form; luminous originality' },
  'Swati':            { ruler: 'Rahu',    deity: 'Vayu (wind god)',                       theme: 'independence, movement, flexibility',               psychologicalQuality: 'capacity to bend without breaking; deep need for freedom; movement as essential to psychological health' },
  'Vishakha':         { ruler: 'Jupiter', deity: 'Indra-Agni (king of gods and fire)',   theme: 'goal-oriented ambition, burning purpose, victory',  psychologicalQuality: 'fierce goal-directedness; will to achieve across long time horizons; difficulty resting in the incomplete' },
  'Anuradha':         { ruler: 'Saturn',  deity: 'Mitra (god of friendship)',             theme: 'devotion, deep loyalty, cooperation',               psychologicalQuality: 'capacity for sustained devoted loyalty across difficulty; depth of bond that endures' },
  'Jyeshtha':         { ruler: 'Mercury', deity: 'Indra (king of gods)',                  theme: 'eldership, protective authority, leadership',       psychologicalQuality: 'protective responsibility toward those in one\'s care; elder instinct; can be overbearing or heroic' },
  'Mula':             { ruler: 'Ketu',    deity: 'Nirriti (goddess of dissolution)',      theme: 'root investigation, dissolution, going to source',  psychologicalQuality: 'compulsion to investigate beneath surfaces; capacity to dismantle what is false; the search for original cause' },
  'Purva Ashadha':    { ruler: 'Venus',   deity: 'Apas (water goddesses)',                theme: 'invincibility, purification, early victory',        psychologicalQuality: 'undefeated inner confidence; cleansing and relentless; early success that requires humility to sustain' },
  'Uttara Ashadha':   { ruler: 'Sun',     deity: 'Vishvadevas (universal gods)',          theme: 'lasting achievement, universal principles',         psychologicalQuality: 'slow arc toward permanent achievement; capacity to defer reward; victory through principle rather than personal will' },
  'Shravana':         { ruler: 'Moon',    deity: 'Vishnu (preserver)',                    theme: 'listening, learning, preservation, connection',     psychologicalQuality: 'gift of genuine listening; capacity to preserve and transmit knowledge; connection as primary mode of being' },
  'Dhanishtha':       { ruler: 'Mars',    deity: 'Eight Vasus (gods of abundance)',       theme: 'abundance, rhythm, fame, timing',                   psychologicalQuality: 'natural sense of rhythm and timing; capacity for abundance; resonance of the person who knows when to act' },
  'Shatabhisha':      { ruler: 'Rahu',    deity: 'Varuna (god of cosmic law and healing)', theme: 'healing, concealment, independent intelligence',  psychologicalQuality: 'depth of healing capacity; instinct to conceal and protect; independent intelligence that works in private' },
  'Purva Bhadrapada': { ruler: 'Jupiter', deity: 'Aja Ekapada (one-footed serpent)',      theme: 'fierce transcendence, ascetic fire, burning ego',   psychologicalQuality: 'capacity to sacrifice comfort for higher purpose; intensity that burns away the ordinary; ascetic streak' },
  'Uttara Bhadrapada':{ ruler: 'Saturn',  deity: 'Ahir Budhnya (serpent of the deep)',   theme: 'patient depth, containment, earned wisdom',         psychologicalQuality: 'deep-ocean stillness; patient wisdom through sustained depth; wisdom earned through containment' },
  'Revati':           { ruler: 'Mercury', deity: 'Pushan (god of journeys)',              theme: 'completion, nourishing the path, abundance',        psychologicalQuality: 'compassion that nourishes those on the path; gentle completion; abundance from having fully arrived' }
}

// ── ASPECT DEFINITIONS ───────────────────────────────────────────────────────

const ASPECT_DEFS = [
  { name: 'Conjunction', angle: 0,   orb: 8, glyph: '☌', nature: 'merger — the two planets operate as a single intensified unit; their energies amplify each other, for better or worse; the combined effect is harder to modulate than either alone', quality: 'intensifying' },
  { name: 'Sextile',     angle: 60,  orb: 6, glyph: '⚹', nature: 'cooperation — the planets can work in concert when a situation calls on both', quality: 'cooperative' },
  { name: 'Square',      angle: 90,  orb: 8, glyph: '□', nature: 'productive friction — the planets pull in incompatible directions; this conflict returns again and again without clean resolution; the most generative difficult aspect', quality: 'tense' },
  { name: 'Trine',       angle: 120, orb: 8, glyph: '△', nature: 'natural flow — the planets work together easily, each supplying what the other\'s function needs', quality: 'flowing' },
  { name: 'Opposition',  angle: 180, orb: 8, glyph: '☍', nature: 'polarization — the person tends to identify with one pole and project the other onto partners or adversaries; what feels external is often an unintegrated internal tension', quality: 'polarizing' }
]

// ── VIMSHOTTARI DASHA ────────────────────────────────────────────────────────

const DASHA_LORDS_ORDER = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']
const DASHA_YEARS_MAP: Record<string, number> = {
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7,
  Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17
}
// Nakshatra index (0–26) → index into DASHA_LORDS_ORDER; repeats in groups of 9
const NAKSHATRA_TO_DASHA_IDX: number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8,  // Ashwini–Ashlesha
  0, 1, 2, 3, 4, 5, 6, 7, 8,  // Magha–Jyeshtha
  0, 1, 2, 3, 4, 5, 6, 7, 8   // Mula–Revati
]
const NAKSHATRAS_ORDERED = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
]

export interface DashaInfo {
  mahadasha: string
  mahaDashaEndDate: string  // YYYY-MM
  antardasha: string
  antarDashaStartDate: string // YYYY-MM
  antarDashaEndDate: string // YYYY-MM
  // Whole days since the antardasha began / until it ends. A reading that names
  // "the current antardasha" days after a boundary is technically right and
  // practically fragile: one arcminute of Moon moves a boundary by ~9 days.
  daysSinceAntarStart: number
  daysToAntarEnd: number
}

// Within this many days of an antardasha boundary, the context flags the
// sub-period as transitional so the reading names it as such.
export const DASHA_TRANSITION_DAYS = 60

// Where the Vimshottari cycle starts for this chart: the lord of the Moon's
// nakshatra and the instant that lord's mahadasha began (before birth, by the
// share of the nakshatra the Moon has already crossed). Shared by the current
// period and the timeline, so the two can never disagree.
interface DashaCycle { birthMS: number; firstStartMS: number; firstLordIdx: number }

const DASHA_MS_PER_YEAR = 365.25 * 24 * 3600 * 1000

function dashaCycle(chartData: DualChartData): DashaCycle | null {
  // No birth time, no dasha. The Moon is cast for noon and can sit ~6° from its
  // true position, which moves the nakshatra — and with it the whole Vimshottari
  // timeline — by years. The Divergence plan already excluded it; the Sidereal
  // sections and the cache key did not, so an unknown-time reading named a
  // mahadasha/antardasha (with TRANSITION warnings) the data cannot support.
  if (chartData.birthData.birthTimeUnknown === true) return null
  const moon = chartData.sidereal.planets.find(p => p.name === 'Moon')
  if (!moon || !moon.nakshatra) return null

  const nakshatraIdx = NAKSHATRAS_ORDERED.indexOf(moon.nakshatra)
  if (nakshatraIdx < 0) return null

  const dashaLordIdx  = NAKSHATRA_TO_DASHA_IDX[nakshatraIdx]
  const nakshatraSize = 360 / 27
  const posInNakshatra = moon.longitude % nakshatraSize
  const fractionElapsed = posInNakshatra / nakshatraSize

  const startDashaYears = DASHA_YEARS_MAP[DASHA_LORDS_ORDER[dashaLordIdx]]
  const elapsedYears    = fractionElapsed * startDashaYears

  const MS_PER_YEAR = DASHA_MS_PER_YEAR
  const bd = chartData.birthData

  // Birth time in UTC milliseconds. Uses birthToUtcMs (setUTCFullYear-based) rather
  // than Date.UTC(bd.year, …), which remaps years 0–99 to 1900–1999 and would place
  // the dasha timeline ~1900 years off for any early-CE birth the API's 1–9999 range
  // permits.
  const birthMS = birthToUtcMs(bd.year, bd.month, bd.day, bd.hour, bd.minute, bd.timezone)

  // When the starting dasha actually began (before birth by elapsedYears)
  const firstDashaStartMS = birthMS - elapsedYears * MS_PER_YEAR

  return { birthMS, firstStartMS: firstDashaStartMS, firstLordIdx: dashaLordIdx }
}

export function computeVimshottariDasha(chartData: DualChartData, now: number = Date.now()): DashaInfo | null {
  const cycle = dashaCycle(chartData)
  if (!cycle) return null
  const MS_PER_YEAR = DASHA_MS_PER_YEAR

  let t      = cycle.firstStartMS
  let lordI  = cycle.firstLordIdx
  let mahadasha      = ''
  let mahaDashaEndMS = 0

  for (let i = 0; i < 20; i++) {
    const lord  = DASHA_LORDS_ORDER[lordI % 9]
    const years = DASHA_YEARS_MAP[lord]
    const endMS = t + years * MS_PER_YEAR
    if (now <= endMS) {
      mahadasha      = lord
      mahaDashaEndMS = endMS
      break
    }
    t = endMS
    lordI++
  }

  if (!mahadasha) return null

  const mahaDashaStartMS = t
  const mahaDashaYears   = DASHA_YEARS_MAP[mahadasha]
  const startAntarI      = DASHA_LORDS_ORDER.indexOf(mahadasha)

  let at          = mahaDashaStartMS
  let antardasha  = ''
  let antarEndMS  = 0

  for (let i = 0; i < 9; i++) {
    const antarLord  = DASHA_LORDS_ORDER[(startAntarI + i) % 9]
    const antarYears = (DASHA_YEARS_MAP[antarLord] / 120) * mahaDashaYears
    const antarEnd   = at + antarYears * MS_PER_YEAR
    if (now <= antarEnd) {
      antardasha = antarLord
      antarEndMS = antarEnd
      break
    }
    at = antarEnd
  }

  if (!antardasha) return null

  // UTC, like every other instant here: local getters made the boundary month
  // depend on the TZ of whichever machine ran it (UTC on Vercel, AEST in a
  // local eval run), so the same chart could name different months.
  const fmtDate = fmtDashaMonth

  const MS_PER_DAY = 24 * 3600 * 1000
  return {
    mahadasha,
    mahaDashaEndDate:    fmtDate(mahaDashaEndMS),
    antardasha,
    antarDashaStartDate: fmtDate(at),
    antarDashaEndDate:   fmtDate(antarEndMS),
    daysSinceAntarStart: Math.floor((now - at) / MS_PER_DAY),
    daysToAntarEnd:      Math.floor((antarEndMS - now) / MS_PER_DAY),
  }
}

const fmtDashaMonth = (ms: number) => {
  const d = new Date(ms)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

// ── DASHA TIMELINE (DOCTRINE.md: DASHA TIMELINE) ─────────────────────────────
// The whole sequence for the Chart tab: data only, never prose. Months only
// (YYYY-MM, UTC), the same precision as the reading's dasha block.

export interface DashaPeriod {
  lord: string
  start: string        // YYYY-MM
  end: string          // YYYY-MM
  startMS: number
  endMS: number
  /** The period was already running at birth; start/startMS are the birth instant. */
  fromBirth: boolean
}

export interface DashaTimeline {
  /** The nine mahadashas from birth, in order. */
  mahadashas: DashaPeriod[]
  /** The antardashas of the mahadasha in effect (empty when none is). */
  antardashas: DashaPeriod[]
  /** Index into mahadashas / antardashas of the period in effect, or -1. */
  currentMaha: number
  currentAntar: number
  /** Set when the antardasha in effect began or ends within DASHA_TRANSITION_DAYS. */
  transition: 'began' | 'ending' | null
}

function period(lord: string, startMS: number, endMS: number, birthMS: number): DashaPeriod {
  const fromBirth = startMS < birthMS
  const s = fromBirth ? birthMS : startMS
  return { lord, start: fmtDashaMonth(s), end: fmtDashaMonth(endMS), startMS: s, endMS, fromBirth }
}

export function computeVimshottariTimeline(chartData: DualChartData, now: number = Date.now()): DashaTimeline | null {
  const cycle = dashaCycle(chartData)
  if (!cycle) return null
  const { birthMS } = cycle

  const mahadashas: DashaPeriod[] = []
  let currentMaha = -1
  let t = cycle.firstStartMS
  for (let i = 0; i < 9; i++) {
    const lord  = DASHA_LORDS_ORDER[(cycle.firstLordIdx + i) % 9]
    const endMS = t + DASHA_YEARS_MAP[lord] * DASHA_MS_PER_YEAR
    mahadashas.push(period(lord, t, endMS, birthMS))
    // Same boundary rule as computeVimshottariDasha: a period runs up to and
    // including its end instant.
    if (currentMaha < 0 && now >= t && now <= endMS) currentMaha = i
    t = endMS
  }

  const antardashas: DashaPeriod[] = []
  let currentAntar = -1
  let transition: DashaTimeline['transition'] = null
  if (currentMaha >= 0) {
    const maha      = mahadashas[currentMaha]
    const mahaStart = maha.fromBirth ? cycle.firstStartMS : maha.startMS
    const mahaYears = DASHA_YEARS_MAP[maha.lord]
    const first     = DASHA_LORDS_ORDER.indexOf(maha.lord)
    let at = mahaStart
    for (let i = 0; i < 9; i++) {
      const lord = DASHA_LORDS_ORDER[(first + i) % 9]
      const end  = at + (DASHA_YEARS_MAP[lord] / 120) * mahaYears * DASHA_MS_PER_YEAR
      if (end > birthMS) {
        if (currentAntar < 0 && now >= at && now <= end) {
          currentAntar = antardashas.length
          const MS_PER_DAY = 24 * 3600 * 1000
          if (Math.floor((now - at) / MS_PER_DAY) <= DASHA_TRANSITION_DAYS) transition = 'began'
          else if (Math.floor((end - now) / MS_PER_DAY) <= DASHA_TRANSITION_DAYS) transition = 'ending'
        }
        antardashas.push(period(lord, at, end, birthMS))
      }
      at = end
    }
  }

  return { mahadashas, antardashas, currentMaha, currentAntar, transition }
}

// The dasha context block, shared by every sidereal section that carries it.
// The current period is computed from today's date, so it is also folded into
// the reading cache key (see reading-cache.ts) — a cached section must never
// name a period that has since ended.
function formatDashaBlock(dasha: DashaInfo): string[] {
  const lines = [
    'ACTIVE VIMSHOTTARI DASHA:',
    `Mahadasha: ${dasha.mahadasha} (until ${dasha.mahaDashaEndDate})`,
    `Antardasha: ${dasha.antardasha} (from ${dasha.antarDashaStartDate} until ${dasha.antarDashaEndDate})`,
  ]
  if (dasha.daysSinceAntarStart <= DASHA_TRANSITION_DAYS) {
    lines.push(`⚠ TRANSITION: the ${dasha.antardasha} antardasha began only ~${dasha.daysSinceAntarStart} days ago. If you name it, say the sub-period has just changed; do not describe it as long-established. Dasha boundaries are sensitive to the Moon's exact degree (one arcminute moves them by about nine days).`)
  } else if (dasha.daysToAntarEnd <= DASHA_TRANSITION_DAYS) {
    lines.push(`⚠ TRANSITION: the ${dasha.antardasha} antardasha ends in ~${dasha.daysToAntarEnd} days. If you name it, say it is closing; do not describe it as the settled current chapter.`)
  }
  lines.push('Note: the period in effect is context only. Name it, with its dates, where it is relevant; it causes, brings or changes nothing, and it is not forced into every section.')
  return lines
}

// The current period as a short stable string, for the reading cache key.
export function currentDashaKey(chartData: DualChartData, now: number = Date.now()): string {
  const d = computeVimshottariDasha(chartData, now)
  return d ? `${d.mahadasha}/${d.antardasha}` : ''
}

// ── YOGA DETECTION ────────────────────────────────────────────────────────────

const SIGNS_ORDERED = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'
]

export function detectMajorYogas(chart: ChartData): string[] {
  const yogas: string[] = []
  const lagnaIdx = SIGNS_ORDERED.indexOf(chart.ascendantSign)
  if (lagnaIdx < 0) return yogas

  const houseSign = (h: number): string => SIGNS_ORDERED[(lagnaIdx + h - 1) % 12]
  const signLord  = (sign: string): string => SIGN_RULERS_VEDIC[sign] || ''
  const KENDRAS   = [1, 4, 7, 10]

  // Pancha Mahapurusha Yogas — angular + dignified planets
  const MAHAPURUSHA = [
    { planet: 'Mars',    ownSigns: ['Aries', 'Scorpio'],          exaltSign: 'Capricorn', yoga: 'Ruchaka' },
    { planet: 'Mercury', ownSigns: ['Gemini', 'Virgo'],           exaltSign: 'Virgo',     yoga: 'Bhadra'  },
    { planet: 'Jupiter', ownSigns: ['Sagittarius', 'Pisces'],     exaltSign: 'Cancer',    yoga: 'Hamsa'   },
    { planet: 'Venus',   ownSigns: ['Taurus', 'Libra'],           exaltSign: 'Pisces',    yoga: 'Malavya' },
    { planet: 'Saturn',  ownSigns: ['Capricorn', 'Aquarius'],     exaltSign: 'Libra',     yoga: 'Shasha'  },
  ]

  for (const { planet, ownSigns, exaltSign, yoga } of MAHAPURUSHA) {
    const p = chart.planets.find(pl => pl.name === planet)
    if (!p) continue
    const inStrength = ownSigns.includes(p.sign) || p.sign === exaltSign
    if (inStrength && KENDRAS.includes(p.house)) {
      const digType = ownSigns.includes(p.sign) ? 'own sign' : 'exaltation'
      yogas.push(`${yoga} Yoga: ${planet} in ${p.sign} (${digType}) in House ${p.house} — strong angular dignity amplifies this planet's significations across the chart`)
    }
  }

  // Raja Yoga — conjunction of a kendra lord and a trikona lord
  // Use filter-based dedup instead of Set spread to stay compatible with ES5 target
  const TRIKONAS     = [1, 5, 9]
  const kendraLordsRaw  = KENDRAS.map(h => signLord(houseSign(h))).filter(Boolean) as string[]
  const trikonaLordsRaw = TRIKONAS.map(h => signLord(houseSign(h))).filter(Boolean) as string[]
  const kendraLords  = kendraLordsRaw.filter((v, i, a) => a.indexOf(v) === i)
  const trikonaLords = trikonaLordsRaw.filter((v, i, a) => a.indexOf(v) === i)

  // A planet can rule both a kendra and a trikona, so the same conjunction can
  // appear as (A, B) and as (B, A). Report each pair once.
  const rajaPairs = new Set<string>()
  for (const kl of kendraLords) {
    for (const tl of trikonaLords) {
      if (kl === tl) continue  // 1st-house lord is already in both lists; skip self-conjunction
      const pairKey = [kl, tl].sort().join('|')
      if (rajaPairs.has(pairKey)) continue
      const klP = chart.planets.find(p => p.name === kl)
      const tlP = chart.planets.find(p => p.name === tl)
      if (!klP || !tlP) continue
      if (klP.house === tlP.house) {
        rajaPairs.add(pairKey)
        const klH = KENDRAS.find(h => signLord(houseSign(h)) === kl)
        const tlH = TRIKONAS.find(h => signLord(houseSign(h)) === tl)
        yogas.push(`Raja Yoga: ${kl} (lord of House ${klH}) and ${tl} (lord of House ${tlH}) conjunct in House ${klP.house} — kendra and trikona rulers aligned`)
      }
    }
  }

  // Viparita Raja Yogas — each is formed by ONE dusthana lord placed in a
  // dusthana: Harsha (6th lord), Sarala (8th lord), Vimala (12th lord). The
  // former check demanded two such lords at once, which silently dropped every
  // chart that has exactly one — the common case.
  const VIPARITA: Array<[number, string]> = [[6, 'Harsha'], [8, 'Sarala'], [12, 'Vimala']]
  const DUSTHANAS = [6, 8, 12]
  for (const [h, name] of VIPARITA) {
    const lord = signLord(houseSign(h))
    const p = chart.planets.find(pl => pl.name === lord)
    if (!p || !DUSTHANAS.includes(p.house)) continue
    const otherHouses = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(x => x !== h && signLord(houseSign(x)) === lord)
    const also = otherHouses.length > 0 ? ` (${lord} also rules House ${otherHouses.join(' and ')}, which the placement colours too)` : ''
    yogas.push(`${name} Yoga (a Viparita Raja Yoga): ${lord}, lord of House ${h}, placed in House ${p.house}${also} — a difficulty-house lord confined in a difficulty house; classically, adversity in that domain turns to advantage. Name it at that size; it is not a promise of ease`)
  }

  return yogas
}

// ── JYOTISH TECHNIQUE ─────────────────────────────────────────────────────────
// The Sidereal reading is labelled as Jyotish, so its evidence must be Jyotish:
// graha drishti (whole-sign planetary aspect), same-sign conjunction, house
// lordship from the Lagna, sign relationship by natural friendship, and the
// classical neecha-bhanga checks. Western degree aspects are frame-invariant
// (the same angles in both zodiacs), so feeding them to the Sidereal sections
// only produced a second telling of the Tropical aspects.

// GRAHAS, OUTER_PLANETS, NATURAL_RELATIONS, VEDIC_EXALTATION/DEBILITATION and
// MOOLATRIKONA live in ./jyotish-status (client-safe), shared with readout.ts.

// Special drishti, counted inclusively from the planet's own house (the 7th
// is universal). The nodes are given none: classical sources disagree on
// whether Rahu/Ketu cast drishti at all, so the engine does not assert one.
const SPECIAL_DRISHTI: Record<string, number[]> = { Mars: [4, 8], Jupiter: [5, 9], Saturn: [3, 10] }

const KENDRA_OFFSETS = [0, 3, 6, 9]  // 1st, 4th, 7th, 10th counted from a reference

function houseFromLagna(chart: ChartData, house: number): string {
  const lagnaIdx = SIGNS_ORDERED.indexOf(chart.ascendantSign)
  return SIGNS_ORDERED[(lagnaIdx + house - 1) % 12]
}

// Houses this planet's drishti falls on, in the order the counts are named.
export function drishtiHouses(planetName: string, house: number): Array<{ count: number; house: number }> {
  if (!(GRAHAS as readonly string[]).includes(planetName)) return []
  const counts = [7, ...(SPECIAL_DRISHTI[planetName] ?? [])].sort((a, b) => a - b)
  return counts.map(count => ({ count, house: ((house - 1 + count - 1) % 12) + 1 }))
}

// Jyotish sign status: exaltation / moolatrikona / own / debilitation, else
// the natural relationship between the planet and the sign's lord.
export function jyotishSignStatus(planet: PlanetPosition): string {
  const name = planet.name
  if (!(GRAHAS as readonly string[]).includes(name)) {
    return 'nodal dignity is contested in classical sources — not scored; read the node through its sign lord and nakshatra lord'
  }
  if (VEDIC_EXALTATION[name] === planet.sign) return `exalted (uccha) in ${planet.sign}`
  if (VEDIC_DEBILITATION[name] === planet.sign) return `debilitated (neecha) in ${planet.sign}`
  const mt = MOOLATRIKONA[name]
  if (mt.sign === planet.sign && planet.degree >= mt.from && planet.degree < mt.to) return `moolatrikona in ${planet.sign}`
  const lord = SIGN_RULERS_VEDIC[planet.sign]
  if (lord === name) return `own sign (swakshetra) in ${planet.sign}`
  const rel = NATURAL_RELATIONS[name]
  if (rel.friends.includes(lord)) return `friend's sign — ${planet.sign} is ruled by ${lord}, a natural friend of ${name}`
  if (rel.enemies.includes(lord)) return `enemy's sign — ${planet.sign} is ruled by ${lord}, a natural enemy of ${name}`
  return `neutral sign — ${planet.sign} is ruled by ${lord}, neutral to ${name}`
}

export { jyotishStatusShort }

/** The dignity label a frame uses for its own placements. */
export function frameDignityLabel(frame: 'tropical' | 'sidereal', name: string, sign: string, degree = 15): string {
  return frame === 'sidereal' ? jyotishStatusShort(name, sign, degree) : computeDignity(name, sign).status
}

/**
 * A coarse condition tier that is comparable ACROSS the two schemes, so the
 * Divergence plan can rank a change in a body's condition without putting a
 * Western term on a Sidereal placement. Each frame's label is still reported
 * in that frame's own vocabulary.
 */
export function conditionTier(label: string): 'strong' | 'neutral' | 'weak' | 'unscored' {
  if (/^(DOMICILE|EXALTATION|exalted|moolatrikona|own sign)/.test(label)) return 'strong'
  if (/^(DETRIMENT|FALL|debilitated)/.test(label)) return 'weak'
  if (/^(peregrine|friend's sign|enemy's sign|neutral sign)$/.test(label)) return 'neutral'
  return 'unscored'
}

// Houses this planet rules from the Lagna.
export function lordshipsOf(chart: ChartData, planetName: string): number[] {
  const out: number[] = []
  for (let h = 1; h <= 12; h++) if (SIGN_RULERS_VEDIC[houseFromLagna(chart, h)] === planetName) out.push(h)
  return out
}

function isKendraFrom(refHouse: number, house: number): boolean {
  return KENDRA_OFFSETS.includes(((house - refHouse) % 12 + 12) % 12)
}

// Classical neecha-bhanga (cancellation of debilitation) conditions, checked
// from both the Lagna and the Moon. Reported as conditions met — never as a
// verdict, because sources weigh them differently.
export function neechaBhangaConditions(chart: ChartData, planet: PlanetPosition, timeKnown = true): string[] {
  const debSign = VEDIC_DEBILITATION[planet.name]
  if (!debSign || debSign !== planet.sign) return []
  const moon = chart.planets.find(p => p.name === 'Moon')
  const met: string[] = []
  const where = (p: PlanetPosition | undefined): string | null => {
    if (!p) return null
    const refs: string[] = []
    // Kendra from the Lagna needs a real Lagna; from the Moon it is sign-based.
    if (timeKnown && isKendraFrom(1, p.house)) refs.push('the Lagna')
    if (moon && isKendraFrom(moon.house, p.house)) refs.push('the Moon')
    return refs.length > 0 ? refs.join(' and from ') : null
  }
  const debLord = chart.planets.find(p => p.name === SIGN_RULERS_VEDIC[debSign])
  const w1 = where(debLord)
  if (debLord && w1) met.push(`${debLord.name}, lord of the debilitation sign ${debSign}, is in a kendra from ${w1} (${debLord.sign}, H${debLord.house})`)
  const exSign = VEDIC_EXALTATION[planet.name]
  const exLord = chart.planets.find(p => p.name === SIGN_RULERS_VEDIC[exSign])
  const w2 = where(exLord)
  if (exLord && w2) met.push(`${exLord.name}, lord of ${planet.name}'s exaltation sign ${exSign}, is in a kendra from ${w2} (${exLord.sign}, H${exLord.house})`)
  const exaltedHere = GRAHAS.find(g => VEDIC_EXALTATION[g] === debSign)
  const exP = exaltedHere ? chart.planets.find(p => p.name === exaltedHere) : undefined
  const w3 = where(exP)
  if (exP && w3) met.push(`${exP.name}, the planet exalted in ${debSign}, is in a kendra from ${w3} (${exP.sign}, H${exP.house})`)
  return met
}

// The Jyotish evidence block for one sidereal body.
function formatJyotishPlanetBlock(planet: PlanetPosition, chart: ChartData, timeKnown = true): string[] {
  const lines: string[] = []
  // Grahas and nodes only: Uranus, Neptune and Pluto cast no drishti and are
  // no one's conjunction or tenant in this frame (audit 2026-12, P1-1).
  const others = chart.planets.filter(p => p.name !== planet.name && !OUTER_PLANETS.has(p.name))

  lines.push(`JYOTISH SIGN STATUS: ${jyotishSignStatus(planet)}`)
  // House lordship is counted from the Lagna; with no birth time the Lagna is a
  // noon placeholder, so the lordships are withheld rather than stated as fact.
  const rules = timeKnown ? lordshipsOf(chart, planet.name) : []
  if (rules.length > 0) {
    lines.push(`HOUSE LORDSHIP (from the ${chart.ascendantSign} Lagna): ${planet.name} rules ${rules.map(h => `H${h} (${houseFromLagna(chart, h)})`).join(' and ')} and sits in H${planet.house} — what those houses signify is carried into H${planet.house}.`)
  }
  const nb = neechaBhangaConditions(chart, planet, timeKnown)
  if (nb.length > 0) {
    lines.push(`NEECHA BHANGA CONDITIONS MET (classical conditions that temper a debilitation; say what each one adds):`)
    nb.forEach(c => lines.push(`  · ${c}`))
  }
  lines.push('')

  // Bulleted so countAspectsInContext scales the band by the relationships
  // actually received — the Jyotish equivalent of the Tropical aspect list.
  lines.push(GRAHA_RELATIONS_HEADER)
  const received: string[] = []
  for (const o of others) {
    if (o.name === 'Ketu' && planet.name === 'Rahu') continue
    if (o.name === 'Rahu' && planet.name === 'Ketu') continue
    if (o.sign === planet.sign) received.push(`• Conjunct (same sign) ${o.name} — ${o.sign} ${fmtDeg(o.degree)}, H${o.house}`)
    for (const d of drishtiHouses(o.name, o.house)) {
      if (d.house === planet.house) received.push(`• Receives the ${ordinal(d.count)}-house drishti of ${o.name} (from ${o.sign}, H${o.house})`)
    }
  }
  if (received.length === 0) lines.push('• None — no planet shares this sign or casts drishti onto this house. Do not assert one.')
  else lines.push(...received)
  lines.push('')

  const cast = drishtiHouses(planet.name, planet.house)
  if (cast.length > 0) {
    lines.push(`DRISHTI CAST BY ${planet.name.toUpperCase()}:`)
    for (const d of cast) {
      const tenants = chart.planets.filter(p => p.house === d.house && p.name !== planet.name && !OUTER_PLANETS.has(p.name)).map(p => p.name)
      lines.push(`  · ${ordinal(d.count)} from itself → H${d.house} (${houseFromLagna(chart, d.house)})${tenants.length > 0 ? `: ${tenants.join(', ')}` : ': no tenants'}`)
    }
    lines.push('')
  } else if (planet.name === 'Rahu' || planet.name === 'Ketu') {
    lines.push('DRISHTI CAST: none asserted — classical sources disagree on nodal drishti.')
    lines.push('')
  }
  return lines
}

// What the Lagna itself receives, plus the full lordship table.
function formatJyotishLagnaBlock(chart: ChartData): string[] {
  const lines: string[] = []
  lines.push(GRAHA_RELATIONS_HEADER)
  const received: string[] = []
  for (const o of chart.planets.filter(p => !OUTER_PLANETS.has(p.name))) {
    if (o.house === 1) received.push(`• ${o.name} occupies the Lagna — ${o.sign} ${fmtDeg(o.degree)}`)
    for (const d of drishtiHouses(o.name, o.house)) {
      if (d.house === 1) received.push(`• The Lagna receives the ${ordinal(d.count)}-house drishti of ${o.name} (from ${o.sign}, H${o.house})`)
    }
  }
  if (received.length === 0) lines.push('• None — no planet occupies the Lagna or casts drishti onto it. Do not assert one.')
  else lines.push(...received)
  lines.push('')
  lines.push('HOUSE LORDS (from this Lagna — where each lord sits):')
  for (let h = 1; h <= 12; h++) {
    const sign = houseFromLagna(chart, h)
    const lord = SIGN_RULERS_VEDIC[sign]
    const lp = chart.planets.find(p => p.name === lord)
    lines.push(`  · H${h} ${sign}: lord ${lord}${lp ? ` in H${lp.house} (${lp.sign})` : ''}`)
  }
  lines.push('')
  return lines
}

export const GRAHA_RELATIONS_HEADER = 'GRAHA RELATIONSHIPS RECEIVED (Jyotish — whole-sign drishti and same-sign conjunction; Western degree aspects are NOT used in this frame):'

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}

// ── CHART FACT HELPERS ────────────────────────────────────────────────────────

// The model asserts weight from orbs, so it is told the weight class rather
// than left to decide that a 7° square has "real force" or that 2.4° is "wide".
export function orbTier(orb: number): 'tight' | 'close' | 'moderate' | 'wide' {
  if (orb <= 2) return 'tight'
  if (orb <= 4) return 'close'
  if (orb <= 6) return 'moderate'
  return 'wide'
}

// Typical daily speed per body. A planet moving at under a quarter of this is
// near a station: an aspect it "applies" to by today's motion may never perfect.
const TYPICAL_SPEED: Record<string, number> = {
  Mercury: 1.2, Venus: 1.2, Mars: 0.52, Jupiter: 0.083, Saturn: 0.034,
  Uranus: 0.012, Neptune: 0.006, Pluto: 0.004,
}
export function isNearStation(p: PlanetPosition): boolean {
  const typical = TYPICAL_SPEED[p.name]
  return typical != null && Math.abs(p.dailyMotion ?? typical) < typical * 0.25
}

// Geometry only: the neighbouring sign when a placement is within 3° of a sign
// boundary, or null away from one. Not a reading instruction — DOCTRINE.md
// (SIGN-BOUNDARY CUSPS — DEREGISTERED) reads such a placement as a normal
// placement in its sign. Used for the Divergence plan's cross-system boundary
// note and by the eval harness's chart annotations.
export function cuspNeighbour(sign: string, degree: number): string | null {
  const i = SIGNS_ORDERED.indexOf(sign)
  if (i < 0) return null
  if (degree < 3) return SIGNS_ORDERED[(i + 11) % 12]
  if (degree >= 27) return SIGNS_ORDERED[(i + 1) % 12]
  return null
}

// ── ENGINE FUNCTIONS ──────────────────────────────────────────────────────────

function angleDiff(a: number, b: number): number {
  let diff = Math.abs(a - b) % 360
  if (diff > 180) diff = 360 - diff
  return diff
}

export const NO_DIGNITY_SCHEME = 'NONE (outside the dignity scheme)'

function computeDignity(planetName: string, signName: string): { status: string; description: string } {
  const d = DIGNITIES[planetName]
  // The Western scheme covers the seven traditional planets only. Labelling the
  // nodes and the outer planets "peregrine" handed the model a dignity term they
  // do not have, and it reasoned from it ("Rahu is peregrine, so this reaching
  // borrows its confidence from the Sun").
  if (!d) return { status: NO_DIGNITY_SCHEME, description: `the dignity scheme covers the seven traditional planets only, so ${planetName} has no dignity and no debility. It is NOT peregrine: never describe it as peregrine, borrowed, unsupported or dependent on its ruler on that basis` }

  if (d.domicile.includes(signName)) {
    // Check for simultaneous exaltation (e.g. Mercury in Virgo)
    const alsoExalted = d.exaltation === signName
    return {
      status: alsoExalted ? 'DOMICILE + EXALTATION' : 'DOMICILE',
      description: alsoExalted
        ? `${planetName} in both domicile and exaltation — maximum self-expression at its most elevated; can tip into over-expression`
        : `${planetName} in its own sign — full access to its natural function; no foreign interference; maximum self-expression`
    }
  }
  if (d.exaltation === signName) {
    return { status: 'EXALTATION', description: `${planetName} in exaltation — honoured and elevated; expresses at its highest potential; can tip into over-expression or idealisation of the function` }
  }
  if (d.detriment.includes(signName)) {
    return { status: 'DETRIMENT', description: `${planetName} in detriment — in the sign opposite its domicile; the natural function is frustrated, redirected, or expressed in complicated ways; must work against the grain of the sign to assert itself` }
  }
  if (d.fall === signName) {
    return { status: 'FALL', description: `${planetName} in fall — opposite exaltation; at its most challenged; must work hardest for results others achieve more naturally, and often at real cost. State the difficulty as a difficulty; do NOT rescue it into depth, resilience, or rarity in the same breath (PART 3, NOTHING MAY BE MADE MORE PALATABLE THAN IT IS)` }
  }
  return { status: 'peregrine', description: 'no special dignity or debility — neutral placement' }
}

// Returns a compact dignity label for the elite chart block
function dignityLabel(planetName: string, signName: string): string {
  const d = DIGNITIES[planetName]
  if (!d) return 'No dignity scheme'
  const isDomicile   = d.domicile.includes(signName)
  const isExaltation = d.exaltation === signName
  const isDetriment  = d.detriment.includes(signName)
  const isFall       = d.fall === signName
  if (isDomicile && isExaltation) return 'Domicile + Exaltation ✓'
  if (isDomicile)   return 'Domicile ✓'
  if (isExaltation) return 'Exaltation ✓'
  if (isDetriment)  return 'Detriment'
  if (isFall)       return 'Fall'
  return 'Peregrine'
}

export interface Aspect {
  planet1: string
  planet2: string
  aspectName: string
  glyph: string
  orb: number
  applying: boolean  // true = orb decreasing (planets converging on exact aspect)
  nature: string
  quality: string
}

export function computeAspects(planets: PlanetPosition[], filter?: string[]): Aspect[] {
  const aspects: Aspect[] = []
  const candidates = planets.filter(p => p.name !== 'Ketu') // Ketu tracked via Rahu axis

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const p1 = candidates[i]
      const p2 = candidates[j]

      if (filter && filter.length > 0 && !filter.includes(p1.name) && !filter.includes(p2.name)) continue

      const diff = angleDiff(p1.longitude, p2.longitude)
      for (const def of ASPECT_DEFS) {
        const orb = Math.abs(diff - def.angle)
        if (orb <= def.orb) {
          // Applying/separating: the direction the orb is moving now, from one
          // minute of each body's daily motion. ⚠ Never a whole day: the Moon
          // moves ~12–15°/day, so a day's step carried an applying Moon aspect
          // within ~6° past exact and reported it as separating.
          const step     = 1 / 1440
          const p1LonNext = p1.longitude + (p1.dailyMotion ?? 0) * step
          const p2LonNext = p2.longitude + (p2.dailyMotion ?? 0) * step
          const orbNext  = Math.abs(angleDiff(p1LonNext, p2LonNext) - def.angle)
          const applying = orbNext < orb

          aspects.push({
            planet1: p1.name,
            planet2: p2.name,
            aspectName: def.name,
            glyph: def.glyph,
            orb: Math.round(orb * 10) / 10,
            applying,
            nature: def.nature,
            quality: def.quality,
          })
          break
        }
      }
    }
  }

  return aspects.sort((a, b) => a.orb - b.orb) // tightest first
}

// Aspects from the Ascendant to each planet.
//
// The Ascendant is an angle, not a body, so it is not a member of chart.planets and
// computeAspects() never sees it. Without this, the Ascendant/Lagna context block
// carried no aspects at all — while SHARED_RULES PART 7 (DEPTH AND LENGTH) instructs the model to work
// "every major aspect with the aspecting planet named" for that very section, and the
// section's word band is aspect-scaled. A model told to work aspects it was never
// given can only pad or invent, so this supplies the real ones.
//
// Orbs are tighter than for planet-to-planet aspects: an angle is a point, not a body
// with its own orb of influence, and the Ascendant is acutely time-sensitive (~1° per
// four minutes of birth time), so a loose orb here would manufacture aspects that a
// few minutes' uncertainty erases. Applying/separating is not reported: the Ascendant
// moves ~360°/day, which swamps every planet's motion and makes the distinction
// meaningless in a natal chart.
const ANGLE_ORB = 5

export interface AngleAspect {
  planet:     string
  aspectName: string
  glyph:      string
  orb:        number
  nature:     string
  quality:    string
}

// Exported for unit testing — pure, no behaviour change.
export function computeAscendantAspects(ascendant: number, planets: PlanetPosition[]): AngleAspect[] {
  const out: AngleAspect[] = []
  for (const p of planets) {
    if (p.name === 'Ketu') continue // tracked via the Rahu axis, as in computeAspects
    const diff = angleDiff(ascendant, p.longitude)
    for (const def of ASPECT_DEFS) {
      const orb = Math.abs(diff - def.angle)
      if (orb <= Math.min(def.orb, ANGLE_ORB)) {
        out.push({
          planet:     p.name,
          aspectName: def.name,
          glyph:      def.glyph,
          orb:        Math.round(orb * 10) / 10,
          nature:     def.nature,
          quality:    def.quality,
        })
        break
      }
    }
  }
  return out.sort((a, b) => a.orb - b.orb) // tightest first
}

function getDispositor(planet: PlanetPosition, allPlanets: PlanetPosition[], vedic = false): string {
  const rulers = vedic ? SIGN_RULERS_VEDIC : SIGN_RULERS_TRADITIONAL
  const rulerName = rulers[planet.sign]
  const rulerPlanet = allPlanets.find(p => p.name === rulerName)
  if (!rulerPlanet) return `${planet.name} in ${planet.sign} → ruler is ${rulerName} (not separately placed in chart)`

  const rulerStatus = frameDignityLabel(vedic ? 'sidereal' : 'tropical', rulerName, rulerPlanet.sign, rulerPlanet.degree)
  return `${planet.name} in ${planet.sign} → ruled by ${rulerName} → ${rulerName} in ${rulerPlanet.sign} H${rulerPlanet.house}${rulerPlanet.retrograde ? ' (R)' : ''} [${rulerStatus}] — the sign of ${planet.name} is governed by a planet placed in ${rulerPlanet.sign} H${rulerPlanet.house}; whatever ${rulerName} does modifies what ${planet.name} can deliver`
}

function buildConflicts(planet: PlanetPosition, aspects: Aspect[], _allPlanets: PlanetPosition[], vedic = false): string[] {
  const conflicts: string[] = []
  const pData = PLANET_CORE[planet.name]
  const sData = SIGN_DATA[planet.sign]
  if (!pData || !sData) return conflicts

  // Western dignity is Tropical-only; the Sidereal condition is the JYOTISH
  // SIGN STATUS line (formatJyotishPlanetBlock).
  const dignity = vedic ? { status: '', description: '' } : computeDignity(planet.name, planet.sign)
  if (dignity.status === 'DETRIMENT') {
    conflicts.push(`${planet.name} is in DETRIMENT in ${planet.sign}: its core drive (${pData.drives}) runs against the grain of ${planet.sign}'s need (${sData.coreNeed}). Direct expression is complicated; the energy is present but frustrated or redirected`)
  }
  if (dignity.status === 'FALL') {
    conflicts.push(`${planet.name} is in FALL in ${planet.sign}: the deepest dignity challenge — both the planet's function and the sign's character resist easy alignment; this placement requires significant effort and often carries a real, standing cost. Name that cost and the situation in which it surfaces; do NOT convert it into depth or resilience in the sentence that raises it (PART 3, NOTHING MAY BE MADE MORE PALATABLE THAN IT IS)`)
  }

  aspects
    .filter(a => (a.planet1 === planet.name || a.planet2 === planet.name) && a.aspectName === 'Square')
    .forEach(sq => {
      const other = sq.planet1 === planet.name ? sq.planet2 : sq.planet1
      const otherData = PLANET_CORE[other]
      if (otherData) {
        conflicts.push(`${planet.name} square ${other} (orb ${sq.orb}°, ${orbTier(sq.orb)}, ${sq.applying ? 'applying' : 'separating'}): ${planet.name}'s drive (${pData.drives}) in ongoing incompatible tension with ${other}'s function (${otherData.coreFunction}). This conflict recurs without clean resolution — generative but perpetually unresolved`)
      }
    })

  aspects
    .filter(a => (a.planet1 === planet.name || a.planet2 === planet.name) && a.aspectName === 'Opposition')
    .forEach(opp => {
      const other = opp.planet1 === planet.name ? opp.planet2 : opp.planet1
      const otherData = PLANET_CORE[other]
      if (otherData) {
        conflicts.push(`${planet.name} opposite ${other} (orb ${opp.orb}°, ${orbTier(opp.orb)}, ${opp.applying ? 'applying' : 'separating'}): polarisation dynamic — person tends to over-identify with ${planet.name}'s function and project ${other}'s (${otherData.coreFunction}) onto partners or external situations`)
      }
    })

  // Conjunctions with natural malefics create a fusion that complicates the benefic planet's function
  const MALEFICS = new Set(['Saturn', 'Mars', 'Rahu', 'Ketu'])
  aspects
    .filter(a => (a.planet1 === planet.name || a.planet2 === planet.name) && a.aspectName === 'Conjunction')
    .forEach(conj => {
      const other = conj.planet1 === planet.name ? conj.planet2 : conj.planet1
      const otherData = PLANET_CORE[other]
      if (otherData && MALEFICS.has(other) && !MALEFICS.has(planet.name)) {
        conflicts.push(`${planet.name} conjunct ${other} (orb ${conj.orb}°, ${orbTier(conj.orb)}, ${conj.applying ? 'applying' : 'separating'}): close fusion with a natural malefic — ${planet.name}'s function (${pData.coreFunction}) is intensified and complicated by ${other}'s character (${otherData.coreFunction}); the energies merge rather than simply conflict, making modulation harder`)
      }
    })

  return conflicts
}

// Strengths / capacities — the symmetric counterpart to buildConflicts.
// buildConflicts was the only evaluative block the context emitted, which skewed
// readings toward diagnosis. This surfaces the planet's genuine capacities with
// equal weight: its constructive capacity, dignified placement, and harmonious aspects.
// These are capacities rendered precisely, NOT affirmations — the reading must give
// them the same airtime and specificity as the difficulties.
const BENEFICS = new Set(['Venus', 'Jupiter'])

function buildStrengths(planet: PlanetPosition, aspects: Aspect[], vedic = false): string[] {
  const strengths: string[] = []
  const pData = PLANET_CORE[planet.name]
  if (!pData) return strengths

  if (pData.gift) {
    strengths.push(`${planet.name}'s constructive capacity: ${pData.gift}`)
  }

  const dignity = vedic ? { status: '' } : computeDignity(planet.name, planet.sign)
  if (['DOMICILE', 'EXALTATION', 'DOMICILE + EXALTATION'].includes(dignity.status)) {
    strengths.push(`${planet.name} is dignified (${dignity.status}) in ${planet.sign}: the function meets little internal resistance and needs no compensating effort to express`)
  }

  aspects
    .filter(a => (a.planet1 === planet.name || a.planet2 === planet.name) && (a.aspectName === 'Trine' || a.aspectName === 'Sextile'))
    .forEach(a => {
      const other = a.planet1 === planet.name ? a.planet2 : a.planet1
      const otherData = PLANET_CORE[other]
      if (!otherData) return
      const otherArena = otherData.coreFunction.split(',').slice(0, 2).join(',').trim()
      // Deliberately no stock caveat ("seldom deliberately deployed", "dormant
      // otherwise"): attached to every trine and sextile, it became a clause
      // the model pasted onto each one, which is recital, not interpretation.
      const flavour = a.aspectName === 'Trine'
        ? 'the two functions coordinate without friction'
        : 'the two functions cooperate'
      strengths.push(`${planet.name} ${a.aspectName.toLowerCase()} ${other} (orb ${a.orb}°, ${orbTier(a.orb)}): ${flavour}; ${planet.name}'s function and ${other}'s (${otherArena}) reinforce one another`)
    })

  aspects
    .filter(a => (a.planet1 === planet.name || a.planet2 === planet.name) && a.aspectName === 'Conjunction')
    .forEach(a => {
      const other = a.planet1 === planet.name ? a.planet2 : a.planet1
      if (!BENEFICS.has(other) || other === planet.name) return
      const otherData = PLANET_CORE[other]
      if (!otherData) return
      const otherArena = otherData.coreFunction.split(',').slice(0, 2).join(',').trim()
      strengths.push(`${planet.name} conjunct ${other} (orb ${a.orb}°): fusion with a natural benefic — ${other}'s ${otherArena} lends grace and ease to how ${planet.name} expresses`)
    })

  return strengths
}

// Situational frame — the symmetric counterpart to buildConflicts.
// buildConflicts answers "where the struggle is"; this answers "when/where it shows up".
// It is pure recombination of facts already in the context (house = arena, sign = mode,
// aspects = triggers), reframed explicitly as lived situation so the reading renders the
// scene a pattern surfaces in, not only the structural difficulty.
function buildSituationalFrame(planet: PlanetPosition, aspects: Aspect[]): string[] {
  const lines: string[] = []
  const hData = HOUSE_DATA[planet.house]
  const sData = SIGN_DATA[planet.sign]

  if (hData) {
    lines.push(`Arena (when/where this surfaces): House ${planet.house} — ${hData.domain}.`)
  }
  if (sData) {
    lines.push(`Mode when activated: ${planet.sign} (${sData.keywords.join(', ')}) — the manner this energy takes once a situation sets it off.`)
  }

  // Aspects are the triggers: the situations that bring two functions live at once.
  const planetAspects = aspects.filter(a => a.planet1 === planet.name || a.planet2 === planet.name)
  for (const a of planetAspects) {
    const other     = a.planet1 === planet.name ? a.planet2 : a.planet1
    const otherData = PLANET_CORE[other]
    if (!otherData) continue
    const otherArena = otherData.coreFunction.split(',').slice(0, 2).join(',').trim()
    lines.push(`Trigger — ${a.aspectName} ${other} (orb ${a.orb}°, ${orbTier(a.orb)}, ${a.applying ? 'applying' : 'separating'}): situations involving ${otherArena}.`)
  }

  return lines
}

// ── FORMATTERS ────────────────────────────────────────────────────────────────

// fmtDeg (degree within a sign) lives in ./format-degree; re-exported for callers.
export { fmtDeg }

/**
 * Produces the compact, human-readable elite chart block injected at the top of
 * every user message.  Format matches the task specification:
 *
 *   TROPICAL CHART
 *   Sun: Leo 14°22' · House 4 · Domicile ✓ · direct
 *   ...
 *   ASPECTS (tightest first)
 *   Sun □ Saturn (orb 2°14' · applying) — Saturn in House 1
 *   ...
 *   CHART RULER
 *   Ascendant: Aries · Ruler: Mars · Mars in House 8, Scorpio, Peregrine
 */
export function formatEliteChartBlock(chart: ChartData, system: 'tropical' | 'sidereal'): string {
  const vedic = system === 'sidereal'
  const lines: string[] = []

  lines.push(`${system.toUpperCase()} CHART`)
  lines.push(`Ascendant: ${chart.ascendantSign} ${fmtDeg(chart.ascendantDegree)} · House 1`)
  lines.push(`MC (Midheaven): ${chart.midheavenSign} ${fmtDeg(chart.midheavenDegree)} · career/public axis (not the Whole Sign 10th-house cusp)`)
  lines.push('')

  // All planetary positions
  // The Sidereal block lists grahas and nodes only: Uranus, Neptune and Pluto
  // are not grahas (audit 2026-12, P1-1), and its labels are Jyotish status.
  for (const p of chart.planets) {
    if (vedic && OUTER_PLANETS.has(p.name)) continue
    const dig  = vedic ? jyotishStatusShort(p.name, p.sign, p.degree) : dignityLabel(p.name, p.sign)
    const dir  = p.retrograde ? 'retrograde ℞' : 'direct'
    let line   = `${p.name}: ${p.sign} ${fmtDeg(p.degree)} · House ${p.house} · ${dig} · ${dir}`
    if (isNearStation(p)) line += ' · near station (barely moving)'
    if (vedic && p.nakshatra) {
      line += ` · ${p.nakshatra} Pada ${p.nakshatraPada}`
    }
    lines.push(line)
  }
  lines.push('')

  // Chart ruler / Lagna lord
  const rulers    = vedic ? SIGN_RULERS_VEDIC : SIGN_RULERS_TRADITIONAL
  const rulerName = rulers[chart.ascendantSign]
  const rulerP    = chart.planets.find(p => p.name === rulerName)
  if (rulerP) {
    const rulerDig = vedic ? jyotishStatusShort(rulerName, rulerP.sign, rulerP.degree) : dignityLabel(rulerName, rulerP.sign)
    lines.push(`${vedic ? 'LAGNA LORD' : 'CHART RULER'}: Ascendant ${chart.ascendantSign} · Ruler: ${rulerName} · ${rulerName} in House ${rulerP.house}, ${rulerP.sign}, ${rulerDig}`)
  }

  return lines.join('\n')
}

export interface WriterFactsOptions {
  /** False when the birth time is unknown. Defaults to true. */
  timeKnown?: boolean
  /** The bodies whose sign changes during the birth day (lib/sign-range.ts), this frame's only. */
  uncertain?: ReadonlyArray<{ name: string; signs: readonly [string, string] }>
}

/**
 * The letter writer's facts (lib/letter/write.ts): placements, signs, houses,
 * dignities and the chart ruler, and for the Tropical frame the aspects by
 * name, strongest first. No orb figure, orb class or applying/separating: the
 * writer states what an aspect does, and the working that weighed it stays
 * with the analysis pass, which keeps the full context. The Midheaven carries
 * no topic gloss: the writer is handed positions, never a topic to copy.
 *
 * With no birth time (DOCTRINE, FRAME TECHNIQUE 6) the Ascendant, Midheaven,
 * houses and chart ruler come from a noon placeholder, so they are left out,
 * not caveated: a writer handed "House 10" with a warning still writes it. A
 * body whose sign changes during the day shows both signs and nothing that
 * depends on which (dignity, nakshatra, its aspects).
 */
export function formatWriterFactsBlock(chart: ChartData, system: 'tropical' | 'sidereal', options: WriterFactsOptions = {}): string {
  const vedic = system === 'sidereal'
  const timeKnown = options.timeKnown !== false
  const uncertain = new Map((options.uncertain ?? []).map(u => [u.name, u.signs]))
  const lines: string[] = [`${system.toUpperCase()} CHART`]

  if (timeKnown) {
    lines.push(`Ascendant: ${chart.ascendantSign} ${fmtDeg(chart.ascendantDegree)} · House 1`)
    lines.push(`MC (Midheaven): ${chart.midheavenSign} ${fmtDeg(chart.midheavenDegree)} · a point of its own, separate from the Whole Sign tenth house`)
  } else {
    lines.push(vedic
      ? 'Birth time unknown: the Lagna, the houses and the Lagna lord depend on it and are left out.'
      : 'Birth time unknown: the Ascendant, the Midheaven, the houses and the chart ruler depend on it and are left out.')
  }
  lines.push('')

  for (const p of chart.planets) {
    if (vedic && OUTER_PLANETS.has(p.name)) continue
    const signs = uncertain.get(p.name)
    if (signs) { lines.push(`${p.name}: ${signs[0]} or ${signs[1]} · sign uncertain without a birth time`); continue }
    const dig = vedic ? jyotishStatusShort(p.name, p.sign, p.degree) : dignityLabel(p.name, p.sign)
    let line = `${p.name}: ${p.sign} ${fmtDeg(p.degree)}${timeKnown ? ` · House ${p.house}` : ''} · ${dig} · ${p.retrograde ? 'retrograde ℞' : 'direct'}`
    if (isNearStation(p)) line += ' · near station (barely moving)'
    if (vedic && p.nakshatra) line += ` · ${p.nakshatra} Pada ${p.nakshatraPada}`
    lines.push(line)
  }

  if (timeKnown) {
    const rulerName = (vedic ? SIGN_RULERS_VEDIC : SIGN_RULERS_TRADITIONAL)[chart.ascendantSign]
    const rulerP = chart.planets.find(p => p.name === rulerName)
    if (rulerP) {
      const rulerDig = vedic ? jyotishStatusShort(rulerName, rulerP.sign, rulerP.degree) : dignityLabel(rulerName, rulerP.sign)
      lines.push('', `${vedic ? 'LAGNA LORD' : 'CHART RULER'}: Ascendant ${chart.ascendantSign} · Ruler: ${rulerName} · ${rulerName} in House ${rulerP.house}, ${rulerP.sign}, ${rulerDig}`)
    }
  }

  const block = lines.join('\n')
  if (vedic) return block
  const names = computeAspects(chart.planets)
    .filter(a => !uncertain.has(a.planet1) && !uncertain.has(a.planet2))
    .sort((a, b) => a.orb - b.orb)
    .map(a => `${a.planet1} ${a.aspectName.toLowerCase()} ${a.planet2}`)
  return names.length ? `${block}\n\nASPECTS (strongest first): ${names.join('; ')}` : block
}

// ── CONTEXT FORMATTERS ────────────────────────────────────────────────────────

// Evidence-weighted Moon cross-reference — replaces the old categorical boolean approach.
// Returns a structured evidence block describing the Moon's attachment/detachment axis
// based on multiple weighted indicators rather than a single sign-element verdict.
interface MoonEvidenceResult {
  attachmentIndicators: string[]
  detachmentIndicators: string[]
  complicatingFactors: string[]
  netBalance: 'attachment-dominated' | 'detachment-dominated' | 'balanced'
}

function computeMoonEvidence(moon: PlanetPosition, allAspects: Aspect[], vedic = false): MoonEvidenceResult {
  const moonSignData  = SIGN_DATA[moon.sign]
  const moonDig       = vedic ? { status: '' } : computeDignity('Moon', moon.sign)
  const moonAspects   = allAspects.filter(a => a.planet1 === 'Moon' || a.planet2 === 'Moon')

  const attachmentIndicators: string[] = []
  const detachmentIndicators: string[] = []
  const complicatingFactors:  string[] = []

  // Sign-based evidence (moderate weight — weaker than house or aspect)
  if (moonSignData) {
    if (moonSignData.element === 'Water') {
      attachmentIndicators.push(`Moon in ${moon.sign} (Water: deep bonding instinct, does not release emotional bonds easily)`)
    } else if (moonSignData.element === 'Earth') {
      attachmentIndicators.push(`Moon in ${moon.sign} (Earth: security through constancy, attaches slowly but deeply)`)
    } else if (moonSignData.element === 'Air') {
      detachmentIndicators.push(`Moon in ${moon.sign} (Air: emotional processing through distance and analysis; needs mental room)`)
    } else if (moonSignData.element === 'Fire') {
      complicatingFactors.push(`Moon in ${moon.sign} (Fire: emotionally responsive and warm but also needs freedom; attachment is present but may not be possessive)`)
    }
  }

  // House-based evidence (strong weight — domain where emotional life plays out)
  if (moon.house === 8) {
    attachmentIndicators.push(`Moon in H8 (transformation/depth: emotional life runs at psychological depth; bonds here do not release cleanly, even after they appear to have ended outwardly)`)
  } else if (moon.house === 4) {
    attachmentIndicators.push(`Moon in H4 (private foundations: emotional life rooted in home and intimate bonds; fiercely protective of what it considers its own)`)
  } else if (moon.house === 2) {
    attachmentIndicators.push(`Moon in H2 (self-worth: emotional security tied to what it possesses or values; attachment carries a possessive quality)`)
  } else if (moon.house === 12) {
    complicatingFactors.push(`Moon in H12 (hidden self: emotional life operates largely below conscious awareness; attachment pattern may be opaque even to the person themselves)`)
  } else if (moon.house === 11) {
    detachmentIndicators.push(`Moon in H11 (collective: emotional needs met through groups and shared purpose rather than intimate possession; warm but non-possessive)`)
  } else if (moon.house === 9) {
    detachmentIndicators.push(`Moon in H9 (expansion: emotional needs include freedom and philosophical space; genuine attachment, but cannot survive prolonged confinement)`)
  } else if (moon.house === 3) {
    detachmentIndicators.push(`Moon in H3 (daily mind: emotional needs channelled through communication and variety; less intense fixity in personal bonds)`)
  }

  // Dignity-based evidence, in the frame's own scheme
  const moonJ = vedic ? jyotishStatusShort('Moon', moon.sign, moon.degree) : ''
  if (moonJ === 'exalted' || moonJ === 'moolatrikona') {
    attachmentIndicators.push(`Moon ${moonJ} in ${moon.sign}: emotional nature at its most settled and receptive; stable, grounded attachment patterns`)
  } else if (moonJ === 'debilitated') {
    complicatingFactors.push(`Moon debilitated (neecha) in ${moon.sign}: emotional functioning under significant pressure; neither attachment nor detachment operates cleanly or predictably`)
  }
  if (moonDig.status === 'EXALTATION') {
    attachmentIndicators.push(`Moon in exaltation (${moon.sign}): emotional nature at its most settled and receptive; stable, grounded attachment patterns`)
  } else if (moonDig.status === 'FALL') {
    complicatingFactors.push(`Moon in fall (${moon.sign}): emotional functioning under significant pressure; neither attachment nor detachment operates cleanly or predictably`)
  } else if (moonDig.status === 'DETRIMENT') {
    complicatingFactors.push(`Moon in detriment (${moon.sign}): emotional instinct works against the sign's character; instinctive responses are complicated and may not match the outward presentation`)
  }

  // Aspect-based evidence (specific, high weight)
  for (const asp of moonAspects) {
    const otherName = asp.planet1 === 'Moon' ? asp.planet2 : asp.planet1
    const orbStr    = `orb ${asp.orb}°`
    const isHard    = ['Conjunction', 'Square', 'Opposition'].includes(asp.aspectName)
    if (otherName === 'Saturn') {
      complicatingFactors.push(`Moon ${asp.glyph} Saturn (${orbStr}): emotional contraction and reserve — attachment may be deep but expressed obliquely, withheld, or blocked under pressure`)
    }
    if (otherName === 'Uranus' && isHard) {
      detachmentIndicators.push(`Moon ${asp.glyph} Uranus (${orbStr}): sudden emotional detachment; unpredictable availability; freedom needs can override sustained attachment without warning`)
    }
    if (otherName === 'Neptune' && isHard) {
      complicatingFactors.push(`Moon ${asp.glyph} Neptune (${orbStr}): emotional boundaries are porous; attachment and dissolution are both heightened; bonds may be idealised or confused`)
    }
    if (otherName === 'Pluto' && isHard) {
      attachmentIndicators.push(`Moon ${asp.glyph} Pluto (${orbStr}): intense psychological bonding; does not release what it has merged with — the person may carry bonds internally long after they appear to have ended outwardly`)
    }
    if (otherName === 'Mars' && isHard) {
      complicatingFactors.push(`Moon ${asp.glyph} Mars (${orbStr}): emotional life charged with reactive energy; intensity and impulsiveness complicate both attachment and detachment`)
    }
  }

  // Compute net balance from evidence counts (complicating factors are neutral for this)
  const attachScore = attachmentIndicators.length
  const detachScore = detachmentIndicators.length
  let netBalance: 'attachment-dominated' | 'detachment-dominated' | 'balanced'
  if (attachScore > detachScore + 1)      netBalance = 'attachment-dominated'
  else if (detachScore > attachScore + 1) netBalance = 'detachment-dominated'
  else                                     netBalance = 'balanced'

  return { attachmentIndicators, detachmentIndicators, complicatingFactors, netBalance }
}

function formatMoonEvidenceBlock(moon: PlanetPosition, chart: ChartData, focalPlanetName: string, withAspects = true): string {
  // The Sidereal frame takes no Western aspects (see formatPlanetBlock): its
  // Moon evidence is sign, house and dignity only.
  const allAspects  = withAspects ? computeAspects(chart.planets) : []
  const vedic       = !withAspects
  const evidence    = computeMoonEvidence(moon, allAspects, vedic)
  const moonDig     = { status: vedic ? jyotishStatusShort('Moon', moon.sign, moon.degree) : computeDignity('Moon', moon.sign).status }
  const lines: string[] = []

  lines.push(`MOON EMOTIONAL EVIDENCE (cross-reference before making behavioural claims about ${focalPlanetName}):`)
  lines.push(`Moon: ${moon.sign} ${moon.degree.toFixed(1)}° | H${moon.house}${moon.retrograde ? ' (R)' : ''} [${moonDig.status}]`)
  lines.push('')

  if (evidence.attachmentIndicators.length > 0) {
    lines.push('Attachment indicators:')
    evidence.attachmentIndicators.forEach(e => lines.push(`  + ${e}`))
  }
  if (evidence.detachmentIndicators.length > 0) {
    lines.push('Detachment / independence indicators:')
    evidence.detachmentIndicators.forEach(e => lines.push(`  - ${e}`))
  }
  if (evidence.complicatingFactors.length > 0) {
    lines.push('Complicating factors:')
    evidence.complicatingFactors.forEach(e => lines.push(`  ~ ${e}`))
  }

  // v10.64: facts only. The rule for using this (name both sides, show what the
  // combination produces) lives in the section instruction and PART 2/PART 6;
  // the old copy here ordered "name the tension" from the data block, pushing
  // closes toward a tension after VALENCE FOLLOWS EVIDENCE removed that.
  const netNote = evidence.netBalance === 'attachment-dominated'
    ? `attachment indicators dominate: the Moon tends to hold on where ${focalPlanetName}'s impulse moves.`
    : evidence.netBalance === 'detachment-dominated'
      ? `detachment indicators dominate: the Moon tends to support ${focalPlanetName}'s independence or capacity to exit.`
      : `mixed: the Moon's indicators pull both ways against ${focalPlanetName}'s drive.`

  lines.push('')
  lines.push(`Evidence balance: ${netNote}`)

  return lines.join('\n')
}

function formatPlanetBlock(planet: PlanetPosition, chart: ChartData, system: 'tropical' | 'sidereal', tropical?: ChartData, timeKnown = true, workedHomes: Map<string, string> = new Map()): string {
  const pData = PLANET_CORE[planet.name]
  const sData = SIGN_DATA[planet.sign]
  const hData = HOUSE_DATA[planet.house]
  const vedic = system === 'sidereal'

  const dignity  = computeDignity(planet.name, planet.sign)
  // Western degree aspects are the same angles in both zodiacs, so they belong
  // to the Tropical reading only. The Sidereal frame gets graha drishti and
  // same-sign conjunction instead (formatJyotishPlanetBlock) — re-feeding the
  // Western list here is what made every Sidereal section re-walk the Tropical
  // aspects ("square Mars still…, square Jupiter still…").
  const aspects  = vedic ? [] : computeAspects(chart.planets, [planet.name])
  const dispositorChain = getDispositor(planet, chart.planets, vedic)
  const conflicts = buildConflicts(planet, aspects, chart.planets, vedic)

  const lines: string[] = []
  lines.push(`── ${planet.name.toUpperCase()} ──────────────────────────────`)
  lines.push(`Placement: ${planet.sign} ${planet.degree.toFixed(1)}° | House ${planet.house}${planet.retrograde ? ' (Retrograde ℞)' : ' (Direct)'}`)
  if (isNearStation(planet)) {
    lines.push(`⚠ NEAR STATION: ${planet.name} is barely moving (${Math.abs(planet.dailyMotion).toFixed(3)}°/day) — it is about to turn ${planet.retrograde ? 'direct' : 'retrograde'} or has just turned. A station is itself significant: the function is concentrated and slow to change. An aspect it "applies" to by today's motion may never perfect; do not call such an aspect intensifying or tightening.`)
  }
  if (planet.nakshatra) lines.push(`Nakshatra: ${planet.nakshatra} Pada ${planet.nakshatraPada}`)

  // Evidence-weighted Moon cross-reference for Sun and Mars
  if (planet.name === 'Sun' || planet.name === 'Mars') {
    const moon = chart.planets.find(p => p.name === 'Moon')
    if (moon) {
      lines.push('')
      lines.push(formatMoonEvidenceBlock(moon, chart, planet.name, !vedic))
    }
  }
  lines.push('')

  lines.push(`CORE FUNCTION OF ${planet.name.toUpperCase()}: ${pData ? `${pData.coreFunction} | ${pData.drives}` : ''}`)
  lines.push('')

  // Sidereal: the Jyotish sign lord, never a modern co-ruler ("Mars/Pluto"):
  // Uranus, Neptune and Pluto are not grahas (DOCTRINE locked decision 4).
  lines.push(`SIGN (${planet.sign}): ${sData ? `${sData.element} ${sData.modality} | ${vedic ? `Sign lord: ${SIGN_RULERS_VEDIC[planet.sign]}` : `Ruler: ${sData.ruler}`} | Core need: ${sData.coreNeed} | Keywords: ${sData.keywords.join(', ')}` : ''}`)
  lines.push('')

  // Tropical only. The Sidereal condition is the JYOTISH SIGN STATUS line.
  if (!vedic) {
    lines.push(`DIGNITY: ${dignity.status} — ${dignity.description}`)
    lines.push('')
  }

  lines.push(`HOUSE H${planet.house}: ${hData ? hData.domain : ''}`)
  lines.push('')

  lines.push('DISPOSITOR / RULERSHIP CHAIN:')
  lines.push(dispositorChain)
  lines.push('')

  if (vedic) {
    lines.push(...formatJyotishPlanetBlock(planet, chart, timeKnown))
  } else if (aspects.length > 0) {
    lines.push('ASPECTS (tightest first):')
    aspects.forEach(a => {
      const other  = a.planet1 === planet.name ? a.planet2 : a.planet1
      const otherP = chart.planets.find(p => p.name === other)
      const stalled = a.applying && ((otherP && isNearStation(otherP)) || isNearStation(planet))
      const appSep = stalled ? 'applying by today\'s motion but a station is near — may never perfect' : a.applying ? 'applying' : 'separating'
      const hInfo  = otherP ? ` | ${other} H${otherP.house}` : ''
      // Kept on the bullet's own line: countAspectsInContext ends the block at
      // the first non-bullet line, so a continuation line would cut the count
      // (and with it the word band) short.
      const home = workedHomes.get(other)
      const read = home ? ` — ALREADY READ in the ${home} section` : ''
      lines.push(`• ${a.aspectName} ${other} (${a.orb}°, ${orbTier(a.orb)}, ${appSep}, ${a.quality})${hInfo}${read}`)
    })
    if (aspects.some(a => workedHomes.has(a.planet1 === planet.name ? a.planet2 : a.planet1))) {
      lines.push(`ALREADY READ: the section named worked that aspect in full and the reader has just read it. Do not work it again from the start, do not give it a sub-heading, and do not retell its moment. Build on it from ${planet.name}'s side: what that contact does to ${planet.name} in particular, and what the two placements produce together that the reader hasn't been told yet, in as much as that needs and no more.`)
    }
    lines.push('')
  }

  const situational = buildSituationalFrame(planet, aspects)
  if (situational.length > 0) {
    lines.push('SITUATIONAL FRAME (when/where this shows up in the life):')
    situational.forEach(s => lines.push(`• ${s}`))
    lines.push('')
  }

  const strengths = buildStrengths(planet, aspects, vedic)
  if (strengths.length > 0) {
    // v10.64: headers are labels. How to use this material is PART 3's
    // WHOLE-PERSON PORTRAIT and PART 1, stated once in the versioned prompt.
    lines.push('STRENGTHS / CAPACITIES:')
    strengths.forEach(s => lines.push(`• ${s}`))
    lines.push('')
  }

  if (conflicts.length > 0) {
    lines.push('TENSIONS / CONTRADICTIONS:')
    conflicts.forEach(c => lines.push(`• ${c}`))
    lines.push('')
  }

  // Nakshatra block for sidereal. Lord and deity are labelled apart because the
  // model conflated them ("Vishnu-ruled" Shravana — its lord is the Moon).
  if (vedic && planet.nakshatra) {
    const nData = NAKSHATRA_DATA[planet.nakshatra]
    if (nData) lines.push(...formatNakshatraLines(planet.nakshatra, planet.nakshatraPada, nData))
  }

  if (vedic && tropical) lines.push(...formatSignShiftLine(planet, tropical))

  return lines.join('\n')
}

function formatNakshatraLines(name: string, pada: number | undefined, nData: { ruler: string; deity: string; theme: string }): string[] {
  // Lord and deity only (DOCTRINE locked decision 4); the table's psychological
  // gloss is a Western reading of a Jyotish point and is not sent (audit P2-4).
  return [
    `NAKSHATRA CONTEXT — ${name.toUpperCase()} (Pada ${pada}):`,
    `Planetary lord (its Vimshottari ruler): ${nData.ruler} | Presiding deity: ${nData.deity}`,
    `Name these as what they are: "${name}, ruled by ${nData.ruler}" and "presided over by ${nData.deity.split(' (')[0]}". A deity is never the nakshatra's ruler.`,
    `Theme: ${nData.theme}`,
    '',
  ]
}

// States the Sidereal shift as a fact instead of leaving the model to infer its
// direction (it wrote "shifted forward a sign" for a move that, under any
// ayanamsa, is always backward) or whether the house moved. A matching house
// number is arithmetic (Whole Sign: the body and the Ascendant both kept their
// sign, or both moved back one) and is labelled so, never offered as content
// (DOCTRINE locked decision 2; audit 2026-12, P1-2).
function formatSignShiftLine(planet: PlanetPosition, tropical: ChartData): string[] {
  const t = tropical.planets.find(p => p.name === planet.name)
  if (!t) return []
  if (t.sign === planet.sign) {
    return [`FRAME SHIFT: same sign in both frames (${planet.sign}); Tropical H${t.house} → Sidereal H${planet.house}${t.house === planet.house ? ' (the same number by arithmetic: the Ascendant also kept its sign; not a finding, give it no meaning)' : ''}.`, '']
  }
  return [
    `FRAME SHIFT: Tropical ${t.sign} ${fmtDeg(t.degree)} H${t.house} → Sidereal ${planet.sign} ${fmtDeg(planet.degree)} H${planet.house}. The ayanamsa moves every position BACKWARD, so this is a move back one sign (${t.sign} → the sign before it, ${planet.sign}) — never "forward". House ${t.house === planet.house ? `number matches (H${planet.house}) only because the Ascendant also moved back a sign: arithmetic, not a finding; give it no meaning` : `changes, H${t.house} → H${planet.house}`}.`,
    '',
  ]
}

function formatAscendantBlock(chart: ChartData, section: 'tropical' | 'sidereal'): string {
  const vedic     = section === 'sidereal'
  const rulers    = vedic ? SIGN_RULERS_VEDIC : SIGN_RULERS_TRADITIONAL
  const signName  = chart.ascendantSign
  const sData     = SIGN_DATA[signName]
  const rulerName = rulers[signName]
  const rulerPlanet = chart.planets.find(p => p.name === rulerName)
  const firstHousePlanets = chart.planets.filter(p => p.house === 1 && !(vedic && OUTER_PLANETS.has(p.name)))

  const lines: string[] = []
  lines.push(`── ${vedic ? 'LAGNA' : 'ASCENDANT'} ──────────────────────────────`)
  lines.push(`${signName} ${chart.ascendantDegree.toFixed(1)}°`)
  lines.push('')

  if (sData) {
    lines.push(`SIGN CHARACTER: ${sData.element} ${sData.modality} | Core need: ${sData.coreNeed}`)
    lines.push(`Keywords: ${sData.keywords.join(', ')}`)
  }
  lines.push('')

  lines.push(`${vedic ? 'LAGNA LORD' : 'CHART RULER'}: ${rulerName}`)
  if (rulerPlanet) {
    const rulerDig   = vedic ? { status: jyotishStatusShort(rulerName, rulerPlanet.sign, rulerPlanet.degree), description: '' } : computeDignity(rulerName, rulerPlanet.sign)
    const rulerHData = HOUSE_DATA[rulerPlanet.house]
    lines.push(`${rulerName} is placed in ${rulerPlanet.sign} H${rulerPlanet.house}${rulerPlanet.retrograde ? ' (R)' : ''} [${rulerDig.status}] — that is, in the ${ordinal(rulerPlanet.house)} house counted from the ${vedic ? 'Lagna' : 'Ascendant'} as the 1st. Use this house number as given; never restate it as a distance ("N houses away").`)
    if (vedic) lines.push(`Lagna lord's Jyotish sign status: ${jyotishSignStatus(rulerPlanet)}`)
    if (!vedic) lines.push(`Ruler dignity: ${rulerDig.description}`)
    if (rulerHData) lines.push(`Ruler operates in: ${rulerHData.domain}`)
  }
  lines.push('')

  if (firstHousePlanets.length > 0) {
    lines.push('PLANETS IN THE 1ST HOUSE:')
    firstHousePlanets.forEach(p => {
      const dig   = { status: frameDignityLabel(section, p.name, p.sign, p.degree) }
      const pData = PLANET_CORE[p.name]
      lines.push(`• ${p.name} in ${p.sign} [${dig.status}]: ${pData?.coreFunction || ''}`)
    })
    lines.push('')
  }

  // The Lagna takes Jyotish evidence (drishti on the 1st, occupants, the house
  // lords), not Western degree aspects — see formatPlanetBlock.
  if (vedic) {
    lines.push(...formatJyotishLagnaBlock(chart))
    return lines.join('\n')
  }

  // Aspects TO the Ascendant. Uses the same 'ASPECTS (tightest first):' header and
  // bullet shape as formatPlanetBlock so countAspectsInContext() scales this
  // section's word band to what the chart actually gives it.
  const ascAspects = computeAscendantAspects(chart.ascendant, chart.planets)
  lines.push('ASPECTS (tightest first):')
  if (ascAspects.length === 0) {
    lines.push(`• None within ${ANGLE_ORB}° orb. The Ascendant is unaspected by any planet at this orb — interpret it through its sign, its ruler's condition, and any 1st-house tenants alone. Do NOT assert an aspect that is not listed here.`)
  } else {
    ascAspects.forEach(a => {
      const pData = PLANET_CORE[a.planet]
      lines.push(`• Ascendant ${a.glyph} ${a.planet} (orb ${a.orb}°, ${orbTier(a.orb)}, ${a.quality}): ${pData ? `${a.planet} — ${pData.coreFunction}. ` : ''}Aspect-type definition (reference only — derive the dynamic from this planet's sign and house, do not paraphrase the definition): ${a.nature}`)
    })
    lines.push(`These are the ONLY aspects to the Ascendant; every other planet is outside the ${ANGLE_ORB}° orb an angle carries. Work these and do not assert any other.`)
  }
  lines.push('')

  return lines.join('\n')
}

export interface DivergenceEvidence {
  id: string
  kind: 'difference' | 'concordance' | 'aspect' | 'limitation' | 'timing' | 'yoga'
  role: 'supporting' | 'complicating' | 'context'
  planets: string[]
  summary: string
  /** For a relationship: the one frame whose technique produced it. */
  frame?: 'tropical' | 'sidereal'
}

export interface DivergenceCandidate {
  id: string
  subject: string
  score: number       // ranking order: structural weight × interpretive weight of the body
  structural: number  // size of the shift alone — what makes a divergence load-bearing
  reasons: string[]
  evidenceIds: string[]
}

export interface DivergencePlan {
  candidates: DivergenceCandidate[]
  evidence: DivergenceEvidence[]
  // Ranked candidates that did NOT make the in-depth cut. THE LAW requires these
  // be named as still unresolved rather than silently dropped, so the plan
  // surfaces them explicitly instead of leaving the model to notice the absence.
  remaining: string[]
  allocation: Record<'agree' | 'diverge' | 'tension' | 'closing', string[]>
}

// Interpretive weight of the body, restoring the ranking rule that used to live
// in the diverge prompt as prose. It belongs here: ranking from chart facts is a
// deterministic job, and a prompt-side ranking instruction cannot be verified.
// Luminaries and angles outrank the personal planets, which outrank the outers.
// The nodes sit with the personal planets — in Jyotish the Rahu/Ketu axis is
// load-bearing, not peripheral.
const DIVERGENCE_BODY_WEIGHT: Record<string, number> = {
  Sun: 6, Moon: 6,
  Mercury: 4, Venus: 4, Mars: 4,
  Rahu: 4, Ketu: 4,
  Jupiter: 2, Saturn: 2, Uranus: 2, Neptune: 2, Pluto: 2,
}

// Bodies walked by the plan. The nodes are included because the synthesis
// sections no longer receive the full chart blocks: if a body is not in the
// plan, the model has no placement for it at all and cannot say anything about
// it without inventing one.
const DIVERGENCE_BODIES = [
  'Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn',
  'Rahu', 'Ketu',
]
// Uranus, Neptune and Pluto are not in the plan: a body the Sidereal frame does
// not read cannot diverge between the frames (audit 2026-12, P1-1).

// A divergence is load-bearing when the shift changes the INTERPRETATION — a
// sign or house crossing, or a change of dignity — never by degree gap alone.
const STRUCTURAL_CUTOFF = 4

/** Deterministic evidence plan used unchanged by all four Divergence sections. */
export function buildDivergencePlan(chartData: DualChartData): DivergencePlan {
  const evidence: DivergenceEvidence[] = []
  const candidates: DivergenceCandidate[] = []
  const unknown = chartData.birthData.birthTimeUnknown === true
  const tropicalAspects = computeAspects(chartData.tropical.planets)
  const chartRulers = unknown ? [] : [
    SIGN_RULERS_TRADITIONAL[chartData.tropical.ascendantSign],
    SIGN_RULERS_VEDIC[chartData.sidereal.ascendantSign],
  ]

  // One body's placement in both frames. Degree, retrogradation and the sidereal
  // nakshatra are carried because the Divergence sections receive ONLY this plan:
  // without the degree no position claim (or the one-frame boundary note) can be
  // checked at all, and without the nakshatra the sidereal half loses its Jyotish grain.
  const describe = (name: string, t: PlanetPosition, s: PlanetPosition): string => {
    const td = frameDignityLabel('tropical', name, t.sign, t.degree)
    const sd = frameDignityLabel('sidereal', name, s.sign, s.degree)
    const tRuler = SIGN_RULERS_TRADITIONAL[t.sign]
    const sRuler = SIGN_RULERS_VEDIC[s.sign]
    const tDisp = chartData.tropical.planets.find(p => p.name === tRuler)
    const sDisp = chartData.sidereal.planets.find(p => p.name === sRuler)
    const house = (p: PlanetPosition) => unknown ? '' : ` H${p.house}`
    const disp = (rulerName: string, p: PlanetPosition | undefined, vedic: boolean) =>
      p ? `${rulerName} in ${p.sign}${house(p)} [${frameDignityLabel(vedic ? 'sidereal' : 'tropical', rulerName, p.sign, p.degree)}]${p.retrograde ? ' ℞' : ''}${vedic && p.nakshatra ? ` · ${p.nakshatra}` : ''}`
        : `${rulerName} (not separately placed)`
    return `Tropical ${name}: ${t.sign} ${fmtDeg(t.degree)}${house(t)} [${td}]${t.retrograde ? ' ℞' : ''}, sign ruler ${disp(tRuler, tDisp, false)}; ` +
           `Sidereal ${name}: ${s.sign} ${fmtDeg(s.degree)}${house(s)} [${sd}]${s.retrograde ? ' ℞' : ''}` +
           `${s.nakshatra ? ` · ${s.nakshatra} Pada ${s.nakshatraPada}` : ''}, sign ruler ${disp(sRuler, sDisp, true)}.`
  }

  for (const name of DIVERGENCE_BODIES) {
    const t = chartData.tropical.planets.find(p => p.name === name)
    const s = chartData.sidereal.planets.find(p => p.name === name)
    if (!t || !s) continue
    // Without a birth time a body that changes sign during the day has no
    // single sign in that frame, so neither a concordance nor a divergence can
    // be claimed for it (audit 2026-12, P0-3). It is named as a limitation.
    const uncertain = uncertainSigns(chartData).filter(u => u.name === name)
    if (uncertain.length) {
      const ranges = uncertain.map(u => `${u.frame === 'tropical' ? 'Tropical' : 'Sidereal'} ${u.signs[0]} or ${u.signs[1]} (crossing about ${u.crossesAt} local time)`).join('; ')
      evidence.push({
        id: `U-${name.toUpperCase()}`, kind: 'limitation', role: 'complicating', planets: [name],
        summary: `SIGN UNCERTAIN: with no birth time, ${name} is ${ranges}. It is not compared: claim neither a held sign nor a divergence for it, and state neither sign as the person's.`,
      })
      continue
    }
    const signChanged  = t.sign !== s.sign
    const houseChanged = !unknown && t.house !== s.house
    const td = frameDignityLabel('tropical', name, t.sign, t.degree)
    const sd = frameDignityLabel('sidereal', name, s.sign, s.degree)
    // DOCTRINE.md retains one boundary observation, and only as divergence
    // content: a body boundary-ambiguous in one frame but settled in the other.
    const tNearBoundary = cuspNeighbour(t.sign, t.degree) !== null
    const sNearBoundary = cuspNeighbour(s.sign, s.degree) !== null
    const boundaryNote  = tNearBoundary === sNearBoundary ? null
      : `within 3° of a sign boundary in the ${tNearBoundary ? 'Tropical' : 'Sidereal'} frame (${tNearBoundary ? t.sign : s.sign} ${fmtDeg(tNearBoundary ? t.degree : s.degree)}), settled away from a boundary in the ${tNearBoundary ? 'Sidereal' : 'Tropical'}`
    const placement = describe(name, t, s)
    const weight = DIVERGENCE_BODY_WEIGHT[name] ?? 2
    const key = name.toUpperCase()

    // CONCORDANCE, in two grades. The sign is the carrier of a placement's
    // character, so a body that holds its sign across both frameworks is
    // concordant EVEN WHEN Whole Sign houses renumber it — which they do on
    // every chart whose Ascendant shifts, i.e. most of them. Requiring the house
    // to match as well made concordance structurally unreachable and emptied the
    // section on ~75% of charts.
    if (!signChanged) {
      const eid = `C-${key}`
      evidence.push({
        id: eid, kind: 'concordance', role: 'supporting', planets: [name],
        summary: `${placement} SIGN HELD: ${name} sits in ${t.sign} in both frames — one sign, read twice: Tropically [${td}], Sidereally [${sd}].${unknown ? '' : houseChanged
            ? ` The house changes, H${t.house} → H${s.house}.`
            : ` The matching house number (H${s.house}) is arithmetic — the Ascendant kept its sign too — and carries no meaning.`} Each frame reads it in its own terms; agreement adds no certainty.`,
      })
      // A same-sign body whose house moves is concordant in character and
      // divergent in domain. Both facts are true; neither cancels the other.
      if (houseChanged) {
        const hid = `D-${key}`
        const tDom = HOUSE_DATA[t.house]?.domain ?? `H${t.house}`
        const sDom = HOUSE_DATA[s.house]?.domain ?? `H${s.house}`
        evidence.push({
          id: hid, kind: 'difference', role: 'context', planets: [name],
          summary: `${name} keeps ${t.sign}; its house changes, H${t.house} (${tDom}) → H${s.house} (${sDom}).`,
        })
        candidates.push({
          id: hid, subject: name, score: 2 + weight, structural: 2,
          reasons: [`house changes (H${t.house} → H${s.house}), sign held`],
          evidenceIds: [hid, eid],
        })
      }
      continue
    }

    const reasons: string[] = []
    let structural = 0
    if (signChanged)  { structural += 4; reasons.push(`sign changes (${t.sign} → ${s.sign})`) }
    if (houseChanged) { structural += 2; reasons.push(`house changes (H${t.house} → H${s.house})`) }
    // Condition is compared by tier, so neither frame's term is forced onto the
    // other: the Tropical label is Western, the Sidereal label is Jyotish.
    const conditionChanged = conditionTier(td) !== conditionTier(sd) && conditionTier(td) !== 'unscored' && conditionTier(sd) !== 'unscored'
    if (conditionChanged) { structural += 3; reasons.push(`condition changes (Tropical ${td} → Sidereal ${sd})`) }

    // The sign ruler is NOT system-specific: SIGN_RULERS_VEDIC is a copy of
    // SIGN_RULERS_TRADITIONAL. A changed ruler is a CONSEQUENCE of the changed
    // sign, already scored above — saying "the systems assign different rulers"
    // would be a fabricated astrological claim. What IS independent information
    // is the dispositor's own condition differing between the two frames.
    const tRuler = SIGN_RULERS_TRADITIONAL[t.sign]
    const sRuler = SIGN_RULERS_VEDIC[s.sign]
    if (tRuler !== sRuler) {
      const tDisp = chartData.tropical.planets.find(p => p.name === tRuler)
      const sDisp = chartData.sidereal.planets.find(p => p.name === sRuler)
      const tDispDig = tDisp ? frameDignityLabel('tropical', tRuler, tDisp.sign, tDisp.degree) : null
      const sDispDig = sDisp ? frameDignityLabel('sidereal', sRuler, sDisp.sign, sDisp.degree) : null
      reasons.push(`sign ruler follows the sign (${tRuler} → ${sRuler})`)
      if (tDispDig && sDispDig && conditionTier(tDispDig) !== conditionTier(sDispDig)) {
        structural += 2
        reasons.push(`dispositor condition differs (${tRuler} [${tDispDig}] / ${sRuler} [${sDispDig}])`)
      }
    }
    if (chartRulers.includes(name)) { structural += 3; reasons.push('rules an Ascendant in this chart') }

    const tight = tropicalAspects.filter(a => (a.planet1 === name || a.planet2 === name) && a.orb <= 3)
    if (tight.length) reasons.push(`${tight.length} tight major aspect${tight.length > 1 ? 's' : ''}`)
    if (boundaryNote) reasons.push(`boundary-ambiguous in one frame only: ${boundaryNote}`)
    if (name === 'Moon' && unknown) { structural -= 3; reasons.push('Moon degree is timing-sensitive because birth time is unknown') }

    evidence.push({
      id: `D-${key}`, kind: 'difference', role: 'context', planets: [name],
      summary: `${placement} Changes: ${[signChanged && 'sign', houseChanged && 'house', conditionChanged && 'condition'].filter(Boolean).join(', ') || 'degree only'}.${boundaryNote ? ` Boundary-ambiguous in one frame only: ${boundaryNote}.` : ''} This is a divergence to be held open, not proof of conflict, suffering, or a coping history.`,
    })
    candidates.push({ id: `D-${key}`, subject: name, score: structural + weight, structural, reasons, evidenceIds: [`D-${key}`] })
  }

  if (!unknown) {
    for (const angle of [
      // Structural weight, not just body weight: a Lagna shift renumbers EVERY
      // house in a Whole Sign chart, which makes it the largest structural shift
      // the ayanamsa can produce. It must never be ranked out of the depth set.
      { subject: 'Ascendant', tSign: chartData.tropical.ascendantSign, tDeg: chartData.tropical.ascendantDegree, sSign: chartData.sidereal.ascendantSign, sDeg: chartData.sidereal.ascendantDegree, id: 'D-ASC', weight: 6, structural: 9 },
      { subject: 'Midheaven', tSign: chartData.tropical.midheavenSign, tDeg: chartData.tropical.midheavenDegree, sSign: chartData.sidereal.midheavenSign, sDeg: chartData.sidereal.midheavenDegree, id: 'D-MC', weight: 5, structural: 5 },
    ]) {
      const tData = SIGN_DATA[angle.tSign]
      const sData = SIGN_DATA[angle.sSign]
      if (angle.tSign === angle.sSign) {
        evidence.push({
          id: angle.id.replace('D-', 'C-'), kind: 'concordance', role: 'supporting', planets: [],
          summary: `${angle.subject} holds ${angle.tSign} ${fmtDeg(angle.tDeg)} across both frameworks (${tData?.element} ${tData?.modality}, core need: ${tData?.coreNeed}) — SIGN HELD: one sign, read twice. Each frame reads it in its own terms; agreement adds no certainty.`,
        })
      } else {
        const elementNote = tData?.element === sData?.element
          ? `Both signs are ${tData?.element} signs.`
          : `Element shifts ${tData?.element} → ${sData?.element}.`
        evidence.push({
          id: angle.id, kind: 'difference', role: 'context', planets: [],
          summary: `Tropical ${angle.subject}: ${angle.tSign} ${fmtDeg(angle.tDeg)} (${tData?.element} ${tData?.modality}, core need: ${tData?.coreNeed}); Sidereal ${angle.subject}: ${angle.sSign} ${fmtDeg(angle.sDeg)} (${sData?.element} ${sData?.modality}, core need: ${sData?.coreNeed}). ${elementNote} Birth time is known, so this angular sign change is available for comparison.`,
        })
        candidates.push({ id: angle.id, subject: angle.subject, score: angle.structural + angle.weight, structural: angle.structural, reasons: [`angular sign changes ${angle.tSign} → ${angle.sSign} (birth time known)`], evidenceIds: [angle.id] })
      }
    }
  }

  // Relationships, each in its own frame's technique (audit 2026-12, P1-2).
  // Tropical: Western degree aspects. Sidereal: whole-sign drishti and
  // same-sign conjunction between grahas and nodes. Neither is carried into the
  // other account, and none is a fact "in both": the same angular separation is
  // read by different technique in each frame, or not at all.
  for (const a of tropicalAspects.filter(a =>
    candidates.some(c => a.planet1 === c.subject || a.planet2 === c.subject) &&
    !(unknown && (a.planet1 === 'Moon' || a.planet2 === 'Moon'))
  )) {
    const eid = `A-${a.planet1.toUpperCase()}-${a.planet2.toUpperCase()}-${a.aspectName.toUpperCase()}`
    evidence.push({ id: eid, kind: 'aspect', frame: 'tropical', role: ['tense', 'polarizing'].includes(a.quality) ? 'complicating' : 'supporting', planets: [a.planet1, a.planet2], summary: `Tropical aspect: ${a.planet1} ${a.glyph} ${a.planet2}, orb ${a.orb}° (${a.applying ? 'applying' : 'separating'}). Tropical evidence only — part of the Tropical account; the Sidereal account does not use degree aspects.` })
    for (const c of candidates) if (c.subject === a.planet1 || c.subject === a.planet2) c.evidenceIds.push(eid)
  }
  // A whole-sign relationship depends on both signs, so a body whose Sidereal
  // sign the birth date does not fix (P0-3) gives none: its noon sign would
  // assert a drishti or conjunction that ends at the crossing.
  const sUncertain = new Set(uncertainSigns(chartData).filter(u => u.frame === 'sidereal').map(u => u.name))
  const sBodies = chartData.sidereal.planets.filter(p => DIVERGENCE_BODIES.includes(p.name) && !sUncertain.has(p.name))
  for (const a of sBodies) for (const b of sBodies) {
    if (a.name >= b.name) continue
    if ((a.name === 'Rahu' && b.name === 'Ketu') || (a.name === 'Ketu' && b.name === 'Rahu')) continue
    if (!candidates.some(c => c.subject === a.name || c.subject === b.name)) continue
    const rel: string[] = []
    if (a.sign === b.sign) rel.push(`${a.name} and ${b.name} share ${a.sign} (same-sign conjunction)`)
    const span = (from: PlanetPosition, to: PlanetPosition) => ((to.signIndex - from.signIndex + 12) % 12) + 1
    for (const [o, t] of [[a, b], [b, a]] as const) {
      const count = span(o, t)
      if (drishtiHouses(o.name, 1).some(d => d.count === count)) rel.push(`${o.name} casts its ${ordinal(count)}-sign drishti onto ${t.name} (${o.sign} → ${t.sign})`)
    }
    if (rel.length === 0) continue
    const eid = `J-${a.name.toUpperCase()}-${b.name.toUpperCase()}`
    evidence.push({ id: eid, kind: 'aspect', frame: 'sidereal', role: 'context', planets: [a.name, b.name], summary: `Sidereal relationship: ${rel.join('; ')}. Sidereal evidence only — part of the Sidereal account.` })
    for (const c of candidates) if (c.subject === a.name || c.subject === b.name) c.evidenceIds.push(eid)
  }

  // Karmic timing context. Restored: it was in the synthesis block before the
  // plan replaced it, and the dasha is what says which of these divergences is
  // live right now rather than merely true.
  const dasha = unknown ? null : computeVimshottariDasha(chartData)
  if (dasha) {
    evidence.push({
      id: 'T-DASHA', kind: 'timing', role: 'context', planets: [dasha.mahadasha, dasha.antardasha],
      summary: `Active Vimshottari dasha: ${dasha.mahadasha} mahadasha (until ${dasha.mahaDashaEndDate}), ${dasha.antardasha} antardasha (until ${dasha.antarDashaEndDate}). The period in effect, named as context with its dates; it causes, brings or changes nothing, and is never a forecast.`,
    })
  }
  // Yogas are facts of the SIDEREAL chart, not cross-system concordance — they
  // carry their own kind so they can never be allocated to the agree section as
  // if both frameworks had independently produced them.
  // Lagna-derived, like the dasha above: excluded when the birth time is unknown.
  ;(unknown ? [] : detectMajorYogas(chartData.sidereal)).forEach((y, i) => {
    evidence.push({ id: `Y-${i + 1}`, kind: 'yoga', role: 'supporting', planets: [], summary: `Sidereal yoga: ${y}` })
  })

  if (unknown) evidence.push({ id: 'L-BIRTH-TIME', kind: 'limitation', role: 'complicating', planets: ['Moon'], summary: 'Birth time unknown: angles, houses, angle-derived ranking, Lagna-derived yogas and dasha timing are excluded. Treat the Moon degree and any very tight Moon aspect as timing-sensitive.' })

  candidates.sort((a, b) => b.score - a.score || a.subject.localeCompare(b.subject))
  // No quota. The chart decides how many divergences are load-bearing: a
  // structural cutoff, then a ceiling so a dense chart cannot overrun the band.
  // Fewer than three is a valid outcome; so is one.
  const selected = candidates.filter(c => c.structural >= STRUCTURAL_CUTOFF).slice(0, 4)
  const remaining = candidates.filter(c => !selected.includes(c))
  const concordances = evidence.filter(e => e.kind === 'concordance').map(e => e.id)

  // The tension section is about the RELATIONSHIP between the leading
  // divergences, so it is allocated the aspects that actually LINK two selected
  // subjects — not a re-list of the candidates themselves, which is what made
  // the same two placements the subject of three consecutive sections.
  const subjects = new Set(selected.map(c => c.subject))
  // Each frame's own links, up to two from each, so the tension is never
  // anchored on one frame's technique alone.
  const linksIn = (frame: 'tropical' | 'sidereal') => {
    const both = evidence.filter(e => e.kind === 'aspect' && e.frame === frame && e.planets.filter(p => subjects.has(p)).length === 2)
    const one  = evidence.filter(e => e.kind === 'aspect' && e.frame === frame && e.planets.some(p => subjects.has(p)))
    return (both.length > 0 ? both : one.slice(0, 1)).slice(0, 2).map(e => e.id)
  }
  const tensionEvidence = [...linksIn('tropical'), ...linksIn('sidereal')]

  return {
    candidates,
    evidence,
    remaining: remaining.map(c => c.id),
    allocation: {
      agree:   concordances,
      diverge: selected.map(c => c.id),
      tension: [...tensionEvidence, ...selected.slice(0, 2).map(c => c.id)],
      closing: selected.map(c => c.id),
    },
  }
}

export function formatSynthesisBlock(chartData: DualChartData): string {
  const plan = buildDivergencePlan(chartData)
  const byId = new Map(plan.evidence.map(e => [e.id, e]))
  const subjectOf = (id: string) => plan.candidates.find(c => c.id === id)?.subject ?? id
  const lines: string[] = []

  lines.push('SHARED DIVERGENCE PLAN — the complete evidence base for all four Divergence sections.')
  lines.push('Work from this plan. Do not recompute aspects, invent placements, or introduce bodies that are not listed here.')
  lines.push('')
  lines.push('RANKED DIVERGENCES (ranked by interpretive weight of the body and structural size of the shift — NOT by degree gap):')
  if (!plan.candidates.length) {
    lines.push('  None. Every compared body keeps its sign, house number and condition in both frames; they differ in degree only. Say so plainly; do not manufacture a divergence.')
  }
  plan.candidates.forEach((c, i) => lines.push(`  ${i + 1}. [${c.id}] ${c.subject} — ${c.reasons.join('; ')}. Evidence: ${c.evidenceIds.join(', ')}`))
  lines.push('')
  lines.push('EVIDENCE DOSSIER:')
  for (const e of plan.evidence) lines.push(`  [${e.id}] (${e.kind}/${e.role}) ${e.summary}`)
  lines.push('')
  lines.push('SECTION ALLOCATION (one plan, four different jobs — each section works its own allocation):')
  const jobs: Record<string, string> = {
    agree:   'each held sign, read once in each frame',
    diverge: 'where the two frameworks part, in depth',
    tension: 'how the leading divergences relate to each other',
    closing: 'how this person lives inside the divergence',
  }
  for (const section of ['agree', 'diverge', 'tension', 'closing'] as const) {
    const ids = plan.allocation[section]
    lines.push(`  ${section} (${jobs[section]}): ${ids.join(', ') || 'NOTHING ALLOCATED — say so plainly and briefly; do not invent material to fill the section, and do not pad. A short, accurate section is correct here.'}`)
  }

  // THE LAW: the divergences that did not make the in-depth cut are still
  // unresolved. They are named here so the diverge section can name them in one
  // compressed clause rather than silently dropping them.
  lines.push('')
  if (plan.remaining.length) {
    lines.push(`STILL UNRESOLVED (named, not walked — these did not make the in-depth cut but remain open): ${plan.remaining.map(id => `${subjectOf(id)} [${id}]`).join(', ')}`)
  } else {
    lines.push('STILL UNRESOLVED: none — every ranked divergence is allocated for depth.')
  }

  // Counts the gate reads back to size this chart's sections. Stated explicitly
  // so the numbers the model works to and the numbers the gate scores against
  // come from the same place.
  const concordanceCount = plan.evidence.filter(e => e.kind === 'concordance').length
  lines.push(`PLAN WEIGHT: ${concordanceCount} concordance(s), ${plan.allocation.diverge.length} divergence(s) allocated for depth, ${plan.remaining.length} named but unwalked.`)
  lines.push('A thin plan means a shorter section, honestly. It never means padding, and it never means inventing a divergence or an agreement the chart does not show.')

  if (!byId.has('T-DASHA')) lines.push('No dasha timing is available for this chart.')

  return lines.join('\n')
}

// ── CHART SHAPE (the opening section, tropical/overview) ──────────────────────
// Until v10.57 the reading opened on the Sun, and the Sun instruction told the
// model to work out the chart's dominant story "internally" and never say it.
// Kay (2026-11-18): it should read like a master astrologer, who starts from the
// whole chart and shows how the placements act on each other. The opening
// section says it, and these are the whole-chart facts it is read from: where
// the ruler chains end, what is strong and what is compromised, what is crowded
// and what is missing. All computed, so the section reasons from facts and
// never from a guess about the chart's structure.
const TRADITIONAL_SEVEN = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
const SHAPE_BODIES = [...TRADITIONAL_SEVEN, 'Uranus', 'Neptune', 'Pluto']

export interface DispositorChain {
  chain: string[]
  /** 'domicile': ends on a planet in its own sign. 'loop': the rulers close a circle (a mutual reception when two long). */
  end: 'domicile' | 'loop'
  loop?: string[]
}

/** Follow traditional sign rulers from `start` until a planet rules its own sign or the chain closes a loop. */
export function dispositorChain(chart: ChartData, start: string): DispositorChain {
  const chain: string[] = [start]
  let cur = start
  for (let i = 0; i < TRADITIONAL_SEVEN.length + 1; i++) {
    const p = chart.planets.find(x => x.name === cur)
    const ruler = p ? SIGN_RULERS_TRADITIONAL[p.sign] : undefined
    if (!p || !ruler || ruler === cur) return { chain, end: 'domicile' }
    const seen = chain.indexOf(ruler)
    if (seen >= 0) return { chain, end: 'loop', loop: chain.slice(seen) }
    chain.push(ruler)
    cur = ruler
  }
  return { chain, end: 'loop', loop: [] }
}

/**
 * One name per loop, whichever planet a chain entered it from. Rotated (never
 * sorted, so a three-planet loop keeps its direction) to start at the planet
 * earliest in TRADITIONAL_SEVEN. Without it, a Mars–Venus mutual reception
 * reached from Mars and from Venus became two "loops" and the block reported
 * no single end when every chain ran into the same one.
 */
function canonicalLoop(loop: string[]): string[] {
  if (loop.length === 0) return loop
  const rank = (n: string) => { const i = (TRADITIONAL_SEVEN as readonly string[]).indexOf(n); return i < 0 ? 99 : i }
  let start = 0
  loop.forEach((n, i) => { if (rank(n) < rank(loop[start])) start = i })
  return [...loop.slice(start), ...loop.slice(0, start)]
}

export function formatChartShapeBlock(chart: ChartData, timeKnown: boolean): string {
  const lines: string[] = []
  const find = (n: string) => chart.planets.find(p => p.name === n)
  const where = (n: string): string => {
    const p = find(n)
    if (!p) return n
    return `${n} in ${p.sign}${timeKnown ? ` H${p.house}` : ''} [${dignityLabel(n, p.sign)}]`
  }

  lines.push('CHART SHAPE — the Tropical chart as one system (computed from the chart block above):')
  lines.push('')

  if (timeKnown) {
    const ruler = SIGN_RULERS_TRADITIONAL[chart.ascendantSign]
    if (ruler) {
      const c = dispositorChain(chart, ruler)
      const tail = c.end === 'domicile'
        ? `ends on ${c.chain[c.chain.length - 1]}, in its own sign`
        : `closes a loop (${(c.loop ?? []).join(' ↔ ')})`
      lines.push(`CHART RULER CHAIN: ${chart.ascendantSign} rising → ${c.chain.map(where).join(' → ')}; the chain ${tail}.`)
    }
  }

  // Where every traditional planet's chain of rulers ends.
  const ends = new Map<string, string[]>()
  for (const name of TRADITIONAL_SEVEN) {
    if (!find(name)) continue
    const c = dispositorChain(chart, name)
    const key = c.end === 'domicile' ? c.chain[c.chain.length - 1] : `loop ${canonicalLoop(c.loop ?? []).join(' ↔ ')}`
    ends.set(key, [...(ends.get(key) ?? []), name])
  }
  // v10.64: membership is computed here so the prose copies a count instead of
  // making one. A live opening section on the reference chart said the Sun
  // "rules six of your planets" and named five: the list it was given
  // ("Sun (own sign) ← Sun, Moon, Mercury, Venus, Jupiter, Saturn") counted the
  // Sun itself, and nothing separated the planet the Sun rules directly from
  // those that only trace back to it (v10.58).
  const membership = (end: string): string => {
    const others  = (ends.get(end) ?? []).filter(n => n !== end)
    if (others.length === 0) return 'no other planet traces back to it'
    const direct  = others.filter(n => { const p = find(n); return p && SIGN_RULERS_TRADITIONAL[p.sign] === end })
    const through = others.filter(n => !direct.includes(n))
    const parts: string[] = []
    if (direct.length > 0)  parts.push(`rules directly (in its sign): ${direct.join(', ')}`)
    if (through.length > 0) parts.push(`trace back to it through another ruler: ${through.join(', ')}`)
    return `${parts.join('; ')} (${others.length} planet${others.length === 1 ? '' : 's'} besides ${end})`
  }
  if (ends.size === 1) {
    const [only] = Array.from(ends.keys())
    lines.push(only.startsWith('loop')
      ? `DISPOSITORS: every planet's chain of rulers runs into one ${only}.`
      : `FINAL DISPOSITOR: ${where(only)}. Every planet's chain of sign rulers ends here; ${membership(only)}.`)
  } else {
    lines.push(`DISPOSITORS: no single final dispositor. Chains end at: ${Array.from(ends.entries()).map(([k, v]) => k.startsWith('loop') ? `${k} ← ${v.join(', ')}` : `${k} (own sign): ${membership(k)}`).join(' · ')}.`)
  }

  // Mutual receptions by sign.
  const receptions: string[] = []
  for (let i = 0; i < TRADITIONAL_SEVEN.length; i++) {
    for (let j = i + 1; j < TRADITIONAL_SEVEN.length; j++) {
      const a = find(TRADITIONAL_SEVEN[i]); const b = find(TRADITIONAL_SEVEN[j])
      if (a && b && SIGN_RULERS_TRADITIONAL[a.sign] === b.name && SIGN_RULERS_TRADITIONAL[b.sign] === a.name) {
        receptions.push(`${a.name} (${a.sign}) ↔ ${b.name} (${b.sign})`)
      }
    }
  }
  if (receptions.length > 0) lines.push(`MUTUAL RECEPTION: ${receptions.join(' · ')}.`)

  const dignified   = TRADITIONAL_SEVEN.filter(n => { const p = find(n); return p && /Domicile|Exaltation/.test(dignityLabel(n, p.sign)) })
  const debilitated = TRADITIONAL_SEVEN.filter(n => { const p = find(n); return p && /Detriment|Fall/.test(dignityLabel(n, p.sign)) })
  lines.push(`DIGNIFIED: ${dignified.length ? dignified.map(where).join(' · ') : 'none'}.`)
  lines.push(`DEBILITATED: ${debilitated.length ? debilitated.map(where).join(' · ') : 'none'}.`)

  if (timeKnown) {
    const angular = SHAPE_BODIES.filter(n => { const p = find(n); return p && [1, 4, 7, 10].includes(p.house) })
    lines.push(`ANGULAR (houses 1, 4, 7, 10): ${angular.length ? angular.map(n => `${n} H${find(n)!.house}`).join(' · ') : 'none'}.`)
  }

  const bySign = new Map<string, string[]>()
  const byHouse = new Map<number, string[]>()
  for (const n of SHAPE_BODIES) {
    const p = find(n); if (!p) continue
    bySign.set(p.sign, [...(bySign.get(p.sign) ?? []), n])
    if (timeKnown) byHouse.set(p.house, [...(byHouse.get(p.house) ?? []), n])
  }
  const stelliums = [
    ...Array.from(bySign.entries()).filter(([, v]) => v.length >= 3).map(([k, v]) => `${k}: ${v.join(', ')}`),
    ...Array.from(byHouse.entries()).filter(([, v]) => v.length >= 3).map(([k, v]) => `House ${k}: ${v.join(', ')}`),
  ]
  if (stelliums.length > 0) lines.push(`STELLIUM (three or more bodies): ${stelliums.join(' · ')}.`)

  // Element and modality balance over the seven, plus the Ascendant when known.
  const counted: Array<[string, string]> = TRADITIONAL_SEVEN
    .map(n => [n, find(n)?.sign] as [string, string | undefined])
    .filter((x): x is [string, string] => Boolean(x[1]))
  if (timeKnown) counted.push(['Ascendant', chart.ascendantSign])
  const tally = (key: 'element' | 'modality', names: string[]) => names.map(name => {
    const who = counted.filter(([, sign]) => SIGN_DATA[sign]?.[key] === name).map(([n]) => n)
    return { name, who }
  })
  const elements   = tally('element', ['Fire', 'Earth', 'Air', 'Water'])
  const modalities = tally('modality', ['Cardinal', 'Fixed', 'Mutable'])
  const fmtTally = (t: { name: string; who: string[] }[]) => t.map(e => `${e.name} ${e.who.length}${e.who.length ? ` (${e.who.join(', ')})` : ''}`).join(' · ')
  // The population is named on the line (audit 2026-12, P0-4): "five of your
  // placements" was true of these 8 points and false of the 12 bodies.
  const population = `the seven traditional planets${timeKnown ? ' and the Ascendant' : ''} (${counted.length}; the outer planets and the nodes are not counted)`
  lines.push(`ELEMENTS, of ${population}: ${fmtTally(elements)}.`)
  lines.push(`MODALITIES, of ${population}: ${fmtTally(modalities)}.`)
  lines.push(`A count from these lines counts planets and names its population in the same sentence ("of the seven traditional planets"), never "your placements".${timeKnown ? ' Where the Ascendant shares the element or modality, say so in its own clause ("…, and so is the Ascendant"), never inside the number.' : ''}`)
  const missing = elements.filter(e => e.who.length === 0).map(e => e.name)
  const crowded = [...elements, ...modalities].filter(e => e.who.length >= 4).map(e => e.name)
  if (missing.length) lines.push(`MISSING ELEMENT: ${missing.join(', ')}.`)
  if (crowded.length) lines.push(`EMPHASIS (four or more): ${crowded.join(', ')}.`)

  const aspects = computeAspects(chart.planets)
  if (aspects.length > 0) {
    const t = aspects[0]
    lines.push('')
    lines.push(`TIGHTEST ASPECT IN THE CHART: ${t.planet1} ${t.aspectName.toLowerCase()} ${t.planet2} (orb ${t.orb}°). No other aspect may be called the tightest, closest or most exact.`)
    const key = aspects.filter(a => a.orb <= 4).slice(0, 8)
    if (key.length > 0) {
      lines.push('KEY ASPECTS IN THE CHART (tight and close only, tightest first):')
      for (const a of key) {
        const p1 = find(a.planet1); const p2 = find(a.planet2)
        const stalled = a.applying && ((p1 && isNearStation(p1)) || (p2 && isNearStation(p2)))
        const motion = stalled ? 'applying, but a station is near' : a.applying ? 'applying' : 'separating'
        const houses = timeKnown && p1 && p2 ? `, ${a.planet1} H${p1.house}, ${a.planet2} H${p2.house}` : ''
        lines.push(`  ${a.planet1} ${a.aspectName.toLowerCase()} ${a.planet2} (orb ${a.orb}°, ${orbTier(a.orb)}, ${motion}${houses})`)
      }
    }
  }

  const retro = SHAPE_BODIES.filter(n => find(n)?.retrograde)
  if (retro.length > 0) lines.push(`RETROGRADE: ${retro.join(', ')}.`)

  return lines.join('\n')
}

// ── PUBLIC API ────────────────────────────────────────────────────────────────

const SECTION_PLANET_MAP: Record<string, Record<string, string[]>> = {
  tropical: {
    overview:       [],
    sun:            ['Sun'],
    moon:           ['Moon'],
    ascendant:      [],
    mercury:        ['Mercury'],
    venus:          ['Venus'],
    mars:           ['Mars'],
    jupiter_saturn: ['Jupiter', 'Saturn'],
    rahu_ketu:      ['Rahu']
  },
  sidereal: {
    lagna:          [],
    sun:            ['Sun'],
    moon:           ['Moon'],
    mercury:        ['Mercury'],
    venus:          ['Venus'],
    mars:           ['Mars'],
    jupiter_saturn: ['Jupiter', 'Saturn'],
    rahu_ketu:      ['Rahu']
  }
}

export interface InterpretationContextOptions {
  // The planetSection keys of the sections of THIS frame the reader has already
  // read. Every planet section walks the aspects to its own planet, so an aspect
  // between two personal planets was being interpreted in full twice — and a
  // third time under key aspects. On the reading Kay reviewed (2026-11-10) the
  // Moon–Venus square was told as the same scene in the Moon, Venus and Mars
  // sections, and Mercury–Jupiter four times. A planet section is told which of
  // its aspects the other planet's section has already walked.
  priorPlanetSections?: string[]
  // Clock for the dasha period; defaults to now. Injected by tests.
  now?: number
}

export function buildInterpretationContext(
  chartData: DualChartData,
  section: 'tropical' | 'sidereal' | 'synthesis',
  planetSection: string,
  options: InterpretationContextOptions = {},
): string {
  const now = options.now ?? Date.now()
  const divider = '═'.repeat(60)
  const birthTimeUnknown = chartData.birthData.birthTimeUnknown === true

  // Prepend birth time caveat when applicable
  const birthTimeCaveat = birthTimeUnknown
    ? `⚠ BIRTH TIME UNKNOWN — NOON APPROXIMATION USED\n` +
      `The birth time was not provided. 12:00 noon has been used as a fallback.\n` +
      `The following data is UNRELIABLE and must NOT be stated with confidence:\n` +
      `  • Ascendant / Lagna (could be any sign within ±6 hours of noon)\n` +
      `  • All house placements (follow from an uncertain Ascendant)\n` +
      `  • Midheaven / MC\n` +
      `  • Moon position (Moon moves ~0.5°/hour, so its degree may be off by up to ~6.5°, and on some dates its sign changes during the day: see SIGN UNCERTAIN below where it is listed)\n` +
      `  • Vimshottari Dasha timing (depends on exact Moon nakshatra position)\n` +
      `Where birth time is unknown, focus interpretation on the planetary sign positions, ` +
      `dignities, and sign-based aspects — which hold for the whole day, except for any body listed under SIGN UNCERTAIN — rather than house placements ` +
      `or Ascendant-derived conclusions. Say that the birth time is unknown ONCE, where it first ` +
      `bears on the reading; if the reading so far has already said it, do not say it again ` +
      `(see WHEN THE BIRTH TIME IS UNKNOWN in the rules).\n`
    : ''

  const signRange = birthTimeUnknown
    ? formatSignUncertainBlock(chartData, section === 'synthesis' ? ['tropical', 'sidereal'] : [section])
    : ''
  const header  = `\n${divider}\nSTRUCTURED INTERPRETATION CONTEXT\n(First-principles reasoning scaffold — use these facts as the foundation for every interpretive claim)\n${divider}\n${birthTimeCaveat}${signRange}`

  if (section === 'synthesis') {
    return header + formatSynthesisBlock(chartData)
  }

  const chart  = section === 'sidereal' ? chartData.sidereal : chartData.tropical
  const system = section === 'sidereal' ? 'sidereal' : 'tropical'
  const lines: string[] = [header]

  if (planetSection === 'ascendant' || planetSection === 'lagna') {
    lines.push(formatAscendantBlock(chart, system))

    const tropAsc = chartData.tropical.ascendantSign
    const sidAsc  = chartData.sidereal.ascendantSign
    if (tropAsc !== sidAsc) {
      lines.push('CROSS-CHART NOTE:')
      lines.push(`Tropical ASC: ${tropAsc} ${fmtDeg(chartData.tropical.ascendantDegree)} | Sidereal Lagna: ${sidAsc} ${fmtDeg(chartData.sidereal.ascendantDegree)} — sign differs between systems (the ayanamsa moves it BACKWARD, ${tropAsc} → ${sidAsc}). Because houses are Whole Sign, every house number is counted from a different sign in each frame.`)
    }

    // Dasha and yogas for lagna section (most relevant)
    if (section === 'sidereal') {
      const dasha = computeVimshottariDasha(chartData, now)
      if (dasha) {
        lines.push('')
        lines.push(...formatDashaBlock(dasha))
      }
      // Yogas are read from the Lagna's houses and lordships: none without a birth time.
      const yogas = birthTimeUnknown ? [] : detectMajorYogas(chart)
      if (yogas.length > 0) {
        lines.push('')
        lines.push('MAJOR YOGAS DETECTED:')
        yogas.forEach(y => lines.push(`• ${y}`))
      }
    }
    return lines.join('\n')
  }

  // The opening section reads the whole Tropical chart, so it gets the whole-chart
  // facts and no single planet's block.
  if (planetSection === 'overview' && section === 'tropical') {
    lines.push(formatChartShapeBlock(chart, !birthTimeUnknown))
    return lines.join('\n')
  }

  const targetPlanets = SECTION_PLANET_MAP[section]?.[planetSection] || []

  // planet → the earlier section of this frame that is its home.
  const workedHomes = new Map<string, string>()
  for (const key of options.priorPlanetSections ?? []) {
    if (key === planetSection) continue
    for (const name of SECTION_PLANET_MAP[section]?.[key] ?? []) {
      if (!targetPlanets.includes(name)) workedHomes.set(name, key === 'jupiter_saturn' ? 'Jupiter and Saturn' : name)
    }
  }

  targetPlanets.forEach(pName => {
    const planet = chart.planets.find(p => p.name === pName)
    if (!planet) return
    lines.push(formatPlanetBlock(planet, chart, system, chartData.tropical, !birthTimeUnknown, workedHomes))
    lines.push('')
  })

  // Ketu simplified block
  if (planetSection === 'rahu_ketu') {
    const ketu = chart.planets.find(p => p.name === 'Ketu')
    if (ketu) {
      const ketuSData = SIGN_DATA[ketu.sign]
      const ketuCore  = PLANET_CORE['Ketu']
      lines.push('── KETU (SOUTH NODE) ─────────────────────────────')
      lines.push(`Placement: ${ketu.sign} ${ketu.degree.toFixed(1)}° | House ${ketu.house}`)
      if (ketu.nakshatra) {
        const nData = NAKSHATRA_DATA[ketu.nakshatra]
        if (nData) lines.push(...formatNakshatraLines(ketu.nakshatra, ketu.nakshatraPada, nData))
      }
      if (system === 'sidereal') {
        lines.push(...formatJyotishPlanetBlock(ketu, chart, !birthTimeUnknown))
        lines.push(...formatSignShiftLine(ketu, chartData.tropical))
      }
      if (ketuSData) {
        lines.push('')
        lines.push(`KETU IN ${ketu.sign.toUpperCase()}: the qualities of ${ketu.sign} (${ketuSData.keywords.join(', ')}) are the competence this person leans on by default and is releasing over-dependence on, as they move toward Rahu's sign/house`)
      }
      if (ketuCore) {
        lines.push('')
        lines.push('STRENGTHS / CAPACITIES:')
        lines.push(`• Ketu's structural strength — ${ketuCore.gift}`)
        lines.push('TENSIONS / CONTRADICTIONS:')
        lines.push(`• Ketu's structural shadow — ${ketuCore.shadow}`)
      }
      lines.push('')
    }
  }

  // Jupiter/Saturn direct relationship note
  if (planetSection === 'jupiter_saturn') {
    const jup = chart.planets.find(p => p.name === 'Jupiter')
    const sat = chart.planets.find(p => p.name === 'Saturn')
    if (jup && sat) {
      // Tropical only: the Sidereal relationship is drishti/conjunction, in the
      // Jyotish blocks above (audit 2026-12, P1-2).
      const jupSatAspects = section === 'tropical' ? computeAspects([jup, sat]) : []
      if (jupSatAspects.length > 0) {
        lines.push('JUPITER–SATURN DIRECT RELATIONSHIP:')
        jupSatAspects.forEach(a => {
          const appSep = a.applying ? 'applying' : 'separating'
          lines.push(`${a.aspectName} (orb ${a.orb}°, ${appSep}): ${a.nature}`)
          lines.push(`Jupiter = expansion, faith, abundance | Saturn = contraction, discipline, limitation — these two forces are in direct ${a.aspectName.toLowerCase()} in this chart`)
        })
        lines.push('')
      }
    }
  }

  // Sidereal sections: include dasha and yoga data
  if (section === 'sidereal' && targetPlanets.length > 0) {
    const dasha = computeVimshottariDasha(chartData, now)
    if (dasha) {
      lines.push('─'.repeat(40))
      lines.push(...formatDashaBlock(dasha))
      lines.push('')
    }
    // Every yoga detected here is defined by houses or lordships from the Lagna,
    // so none is computed from a noon placeholder Lagna.
    const yogas = birthTimeUnknown ? [] : detectMajorYogas(chart)
    if (yogas.length > 0) {
      lines.push('MAJOR YOGAS DETECTED:')
      yogas.forEach(y => lines.push(`• ${y}`))
      lines.push('')
    }
  }

  // Cross-chart accuracy note for tropical
  if (section === 'tropical' && targetPlanets.length > 0) {
    lines.push('─'.repeat(40))
    lines.push('CROSS-CHART ACCURACY NOTE:')
    targetPlanets.forEach(pName => {
      const tropP = chartData.tropical.planets.find(p => p.name === pName)
      const sidP  = chartData.sidereal.planets.find(p => p.name === pName)
      if (tropP && sidP && birthTimeUnknown) {
        // No houses without a birth time — compare the signs alone.
        lines.push(tropP.sign !== sidP.sign
          ? `${pName}: Tropical ${tropP.sign} vs. Sidereal ${sidP.sign} — sign shifts (${tropP.sign} → ${sidP.sign})`
          : `${pName}: same sign in both systems (${tropP.sign}); houses are unknown without a birth time`)
      } else if (tropP && sidP) {
        const signShift  = tropP.sign  !== sidP.sign
        const houseShift = tropP.house !== sidP.house
        if (signShift || houseShift) {
          lines.push(`${pName}: Tropical ${tropP.sign} H${tropP.house} vs. Sidereal ${sidP.sign} H${sidP.house}${signShift ? ` — sign shifts (${tropP.sign} → ${sidP.sign})` : ''}`)
        } else {
          lines.push(`${pName}: same sign in both systems (${tropP.sign}); the house number matches (H${tropP.house}) by arithmetic, not as a finding`)
        }
      }
    })
    lines.push('')
  }

  return lines.join('\n')
}

// ── The Chart tab's body entries (lib/entries/write-entry.ts) ─────────────────
// One body, one frame: its own placement block and nothing else from the
// chart. Tropical carries sign, house, dignity, dispositor and the aspects the
// body receives; Sidereal carries sign status, nakshatra with lord and deity,
// lordships, drishti received and cast, and the dasha period only when the body
// is its lord. null when the chart cannot give the entry (an Ascendant with no
// birth time, or a body this instrument does not read).
export const ENTRY_BODIES = ['ascendant', 'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'rahu', 'ketu'] as const
export type EntryBody = typeof ENTRY_BODIES[number]

export function isEntryBody(v: unknown): v is EntryBody {
  return typeof v === 'string' && (ENTRY_BODIES as readonly string[]).includes(v)
}

export function buildBodyEntryFacts(
  chartData: DualChartData,
  frame: 'tropical' | 'sidereal',
  body: EntryBody,
  now: number = Date.now(),
): string | null {
  const timeKnown = chartData.birthData.birthTimeUnknown !== true
  const chart = frame === 'sidereal' ? chartData.sidereal : chartData.tropical
  const lines: string[] = []
  if (!timeKnown) {
    lines.push('⚠ BIRTH TIME UNKNOWN — NOON APPROXIMATION USED. Every house number, house lordship, Ascendant and Midheaven in these facts comes from that placeholder and is unreliable: state none of them as fact.')
    lines.push(formatSignUncertainBlock(chartData, [frame]))
  }

  if (body === 'ascendant') {
    if (!timeKnown) return null
    lines.push(formatAscendantBlock(chart, frame))
    return lines.join('\n').trim()
  }

  const planet = chart.planets.find(p => p.name.toLowerCase() === body)
  if (!planet) return null
  lines.push(formatPlanetBlock(planet, chart, frame, chartData.tropical, timeKnown, new Map()))
  if (frame === 'sidereal' && timeKnown) {
    const dasha = computeVimshottariDasha(chartData, now)
    if (dasha && (dasha.mahadasha === planet.name || dasha.antardasha === planet.name)) {
      lines.push('')
      lines.push(...formatDashaBlock(dasha))
    }
  }
  return lines.join('\n').trim()
}
