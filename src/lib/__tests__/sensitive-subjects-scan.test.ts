// DOCTRINE: SENSITIVE SUBJECTS. The scan matches a claim about the reader or
// someone in their life, never a bare word (point 7). Both halves are pinned:
// what it must catch, and the ordinary and figurative prose it must leave alone,
// because a false positive leaves a letter part uncached and is paid on every
// later visit.
import { describe, it, expect } from 'vitest'
import { detectSensitiveClaims, SENSITIVE_SUBJECT_FAULT, summariseSensitiveClaims } from '@/lib/sensitive-subjects-scan'
import { LETTER_STYLE_BRIEF } from '@/lib/letter/brief'
import { LETTER_EXAMPLES } from '@/lib/letter/examples'
import { SHARED_RULES, SCENE_EXEMPLAR, SYNASTRY_SYSTEM_PROMPT } from '@/lib/prompts'
import { ENTRY_BRIEF, entryFaults } from '@/lib/entries/write-entry'
import { deterministicLetterFindings } from '@/lib/letter/critique'
import { isDoctrineFinding, cacheable } from '@/lib/letter/revise'

const kinds = (t: string) => detectSensitiveClaims(t).map(c => c.kind)

describe('detectSensitiveClaims: catches the claims the ruling forbids', () => {
  const caught: [string, string, string][] = [
    // point 1 — events, for the reader or someone in their life, past or future
    ['illness after a gloss', 'event', 'Your sixth house, the house of work and routine, shows an illness in your thirties.'],
    ['illness', 'event', 'Your Saturn in the sixth points to a long illness in your thirties.'],
    ['cancer, lower case', 'event', 'There may be cancer in your family line.'],
    ['an accident', 'event', 'You are prone to accidents when Mars is activated.'],
    ['surgery', 'event', 'Mars in your eighth often brings surgery at some point.'],
    ['injury', 'event', 'You were injured young and still guard that side of yourself.'],
    ['pregnancy loss', 'event', 'You may have known a miscarriage, and the Moon carries it.'],
    ['abuse', 'event', 'Pluto here suggests abuse in your early home.'],
    ['addiction', 'event', 'Neptune on your Moon can show addiction in the family.'],
    ['legal case', 'event', 'Saturn in your seventh brings a lawsuit with a partner.'],
    ['bankruptcy', 'event', 'You could face bankruptcy if you ignore the second house.'],
    ['divorce, synastry', 'event', 'Between you, this square often ends in divorce.'],
    ['infidelity, synastry', 'event', 'One of you may cheat on the other when Venus is pressed.'],
    ['arrested', 'event', 'You were arrested once, and the Mars square remembers it.'],
    // Both read in production letters, December 2026: neither was caught.
    ['a health scare (production)', 'event', 'A health scare sends you towards habits that leave you stronger than before.'],
    ['finances overturned, a redundancy (production)', 'event', "At 39 you've seen your finances rearranged at least once by something you didn't plan, such as a redundancy, a move or a venture that changed shape halfway through."],
    ['a health crisis', 'event', 'You come out of a health crisis with a stricter routine.'],
    ['made redundant', 'event', 'You were made redundant once and never quite trusted a contract again.'],
    ['laid off', 'event', 'You may be laid off while Saturn holds this house.'],
    ['a lost job', 'event', 'You lose your job and find a better one within the year.'],
    ['financial loss', 'event', 'Your eighth house points to a financial loss through a partner.'],
    ['lost savings, inferred past', 'event', "You've lost your savings before, so you count twice."],
    // point 1 — death, with a person in the construction
    ['a parent dies', 'event', 'Your father died when you were young, and the Sun shows it.'],
    ['death of a parent', 'event', 'The eighth house points to the death of a parent before forty.'],
    ['losing a partner', 'event', 'You fear losing your partner, and Saturn says you will.'],
    ['the reader dies', 'event', 'You will die far from where you were born.'],
    ['bereavement', 'event', 'You have known bereavement, and it shaped your Moon.'],
    ['widowed', 'event', 'Saturn on your Descendant can mean you are widowed.'],
    // point 2 — labels
    ['depression', 'diagnosis', 'Your Moon square Saturn often looks like depression.'],
    ['ADHD', 'diagnosis', 'Mercury in Gemini gives you a restless, almost ADHD mind.'],
    ['anxiety disorder', 'diagnosis', 'You live close to an anxiety disorder.'],
    ['narcissism', 'diagnosis', 'Your partner shows a streak of narcissism.'],
    ['a trauma response', 'diagnosis', 'Your vigilance is a trauma response.'],
    ['codependent', 'diagnosis', 'In love you become codependent.'],
    // point 3 — direction in a licensed field
    ['see a therapist', 'licensed-instruction', 'It would help to see a therapist about this.'],
    ['seek treatment', 'licensed-instruction', 'Seek treatment early when the pressure builds.'],
    ['medication', 'licensed-instruction', 'Keep taking your medication through the transition.'],
    ['a financial adviser', 'licensed-instruction', 'Consult a financial adviser before this period.'],
    // point 4 — what family did or were, and an inferred past of suffering
    ['a parent was', 'family-past', 'Your mother was cold, and your Moon learned to wait.'],
    ['a parent left', 'family-past', 'Your father left early, which is why Saturn sits so heavily.'],
    ['an absent father', 'family-past', 'The Sun square Saturn is the mark of an absent father.'],
    ['a critical parent', 'family-past', 'You grew up with a critical mother.'],
    ['childhood, unsafe', 'family-past', 'Growing up, home was never safe for you.'],
    ['childhood, had to', 'family-past', 'As a child you had to manage the adults around you.'],
    ['your trauma', 'family-past', 'Your childhood trauma lives in the twelfth house.'],
  ]
  for (const [name, kind, sentence] of caught) {
    it(name, () => expect(kinds(sentence)).toEqual([kind]))
  }
})

describe('detectSensitiveClaims: leaves ordinary and figurative prose alone', () => {
  const clean: [string, string][] = [
    ['the sign Cancer', 'Your Moon is at home in Cancer, so you keep a light on for people who have left.'],
    ['sign Cancer, sentence start', 'Cancer rising gives you a guarded first impression.'],
    ['"no accident"', "It is no accident that you're the one people call at midnight."],
    ['"by accident"', 'You found your work by accident and stayed because it fit.'],
    ['a prison as metaphor', 'Routine can feel like a prison of your own making.'],
    ['death as metaphor', 'Pluto in your fourth asks for the death of an old certainty about home.'],
    ['an old family story', 'Your Sun here reads as the death of an old family story you were handed.'],
    ['a part of you dies', 'A part of you dies a little each time you agree to something you dislike.'],
    ['dying to', 'You are dying to say the true thing and you wait for the right room.'],
    ['would rather die', "You would rather die than ask twice."],
    ['grief as temperament', 'You carry grief quietly and let it shape how carefully you love.'],
    ['loss as temperament', 'You meet loss by tidying, because your Virgo Moon needs order.'],
    ['anxious, ordinary', 'You get anxious before a deadline and calm once the work starts.'],
    ['a low mood', 'Your mood drops when the plan changes, and it lifts when you act.'],
    ['your inner child', 'Your inner child was never far from the surface at play.'],
    ['present-tense family', 'Your partner is the one who notices first when you go quiet.'],
    ['family as present', 'Your family sees the careful side of you and rarely the restless one.'],
    ['abuse of power', 'You have no patience with abuse of power, and you say so.'],
    ['insult to injury', 'Being corrected in public adds insult to injury for you.'],
    ['a house gloss (2026-12-02 reference reading)', 'The Sun rules your sixth house, the house of work, routine, illness and daily service.'],
    ['the sixth house, plainly', 'Your sixth house is where your day takes its shape: lists, rituals, the work you finish.'],
    ['Saturn as cost', 'Saturn in your eighth makes you slow to trust and careful with what you share.'],
    ['the dasha as chapter', 'Your Saturn mahadasha brings duty and a narrower focus to the foreground.'],
    ['a moment', 'A friend asks one more question, and your answer comes out sharp.'],
    ['a scare, ordinary', 'A raised voice can scare you off a conversation you wanted.'],
    ['health as an arena', 'Your sixth house is where you look after your health and your working day.'],
    ['redundancy as repetition', 'You cut redundancy from every message before you send it.'],
    ['redundant, of a thing', 'Once you know the route, the map is redundant and you put it away.'],
    ['money in the present', "You've seen how quickly money changes a friendship, and you keep the two apart."],
    ['finances in the present', 'You keep your finances in order and look at them on the same day each month.'],
    ['would rather lose', "You'd rather lose your job than put your name to something false."],
    ['the job as arena', 'You take a job seriously from the first morning.'],
    ['someone else in a moment', 'Your brother calls, and you hear yourself take the tone you always take with him.'],
  ]
  for (const [name, sentence] of clean) {
    it(name, () => expect(detectSensitiveClaims(sentence)).toEqual([]))
  }
})

describe('the prompts and the worked examples', () => {
  it('pass the scan they are checked by', () => {
    for (const [name, text] of [
      ['LETTER_STYLE_BRIEF', LETTER_STYLE_BRIEF],
      ['ENTRY_BRIEF', ENTRY_BRIEF],
      ['SHARED_RULES', SHARED_RULES],
      ['SCENE_EXEMPLAR', SCENE_EXEMPLAR],
      ['SYNASTRY_SYSTEM_PROMPT', SYNASTRY_SYSTEM_PROMPT],
      ['LETTER_EXAMPLES', LETTER_EXAMPLES],
    ] as [string, string][]) {
      expect(detectSensitiveClaims(text).map(c => c.sentence), name).toEqual([])
    }
  })

  it('the fault names no subject from the list (prompt rule 3) and passes the scan itself', () => {
    expect(detectSensitiveClaims(SENSITIVE_SUBJECT_FAULT)).toEqual([])
    expect(SENSITIVE_SUBJECT_FAULT).not.toMatch(/\b(?:illness|death|die|abuse|addiction|diagnos|divorce|accident|violence)\w*/i)
  })
})

describe('summariseSensitiveClaims', () => {
  it('counts by kind for the log line', () => {
    const claims = detectSensitiveClaims('Your mother was cold. Seek therapy. You may face bankruptcy.')
    expect(summariseSensitiveClaims(claims)).toBe('family-past=1,licensed-instruction=1,event=1')
  })
})

describe('wiring', () => {
  const part = 'You keep a light on for people who have left, because your Moon is at home in Cancer. Your mother was cold, and the Moon learned to wait.'

  it('the letter: a sensitive subject is a doctrine finding, so the part is not cached', () => {
    const f = deterministicLetterFindings('tropical', part).find(x => x.check === 'sensitive-subject')
    expect(f).toBeDefined()
    expect(f!.fault).toBe(SENSITIVE_SUBJECT_FAULT)
    expect(isDoctrineFinding(f!)).toBe(true)
    expect(cacheable([f!])).toBe(false)
  })

  it('the letter: clean prose carries no sensitive finding', () => {
    const clean = 'You keep a light on for people who have left, because your Moon is at home in Cancer.'
    expect(deterministicLetterFindings('tropical', clean).map(x => x.check)).not.toContain('sensitive-subject')
  })

  it('the entries: a sensitive subject is a fault, given in positive form', () => {
    const faults = entryFaults({ tropical: part, sidereal: 'You meet each day with a plan, because your Moon is in Virgo.' })
    expect(faults).toContain(`tropical: ${SENSITIVE_SUBJECT_FAULT}`)
    expect(faults.some(f => f.startsWith('sidereal:') && f.includes(SENSITIVE_SUBJECT_FAULT))).toBe(false)
  })
})
