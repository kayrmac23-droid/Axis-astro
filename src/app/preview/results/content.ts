// The words for the results-page preview: one made-up chart (EXAMPLE_BIRTH),
// written by hand. Sun, Moon, Mercury and Mars are the worked entries the
// writer is taught from; the rest are written to match them.
import type { MainBody } from '@/lib/main-reading/bodies'
import { MAIN_EXAMPLES } from '@/lib/main-reading/examples'
import { EXAMPLE_TROPICAL_THEME } from '@/lib/letter/examples'

export interface PreviewEntry { body: MainBody; tropical: string; sidereal: string; together: string[] }

const worked = (body: MainBody) => MAIN_EXAMPLES.find(e => e.body === body)!.text.split('\n\n')
const paragraphs = (s: string) => s.split('\n\n').filter(p => !p.startsWith('#'))

export const OPENING = 'You want to rise, and you want to do it your own way.'

export const ENTRIES: PreviewEntry[] = [
  {
    body: 'asc',
    tropical: 'You come across as steady. People relax around you and assume there’s no rush.',
    sidereal: 'You come across as ready to go. People feel you want to start before they do.',
    together: [
      `You look calm, and you’re usually in a hurry. You wait longer than you’d like to, because you don’t want to be seen rushing anyone. Then you go all at once, and people who thought there was plenty of time find you’ve started without them.`,
      `Venus speaks for you in the Tropical chart and Mars speaks for you in the Sidereal, and both are very strong. You can charm people and you can push them, and you nearly always try charm first. Those who have only met the charm are startled by the push. To you they’re the same thing: you’re being pleasant because you mean to get there.`,
      `Pluto sits opposite your rising sign in the Tropical chart and Mars looks straight at it in the Sidereal, so people sense force in you before you’ve used any. Some step back and some pick a fight. You soften your voice to make up for it, which works on strangers and rarely on people who know you.`,
    ],
  },
  {
    body: 'sun',
    tropical: 'You find yourself through other people: friends, groups, a cause you share.',
    sidereal: 'You find yourself alone, out of sight, when nobody needs anything from you.',
    together: worked('sun'),
  },
  {
    body: 'moon',
    tropical: 'You feel everything, and you look after people by staying close.',
    sidereal: 'You talk your feelings through, and you need variety to stay well.',
    together: worked('moon'),
  },
  {
    body: 'mercury',
    tropical: 'You think fast and say it straight.',
    sidereal: 'You think in impressions, and the words come later.',
    together: worked('mercury'),
  },
  {
    body: 'venus',
    tropical: 'You love without holding much back, and you forgive a great deal.',
    sidereal: 'You love as a friend first, and you need room of your own.',
    together: [
      `You love generously and from a slight distance. You’ll forgive almost anything, and you go quiet the moment someone treats your time as theirs. People feel very loved by you and slightly unsure of you, often on the same day.`,
      `Venus is in your 11th house, so the people you love tend to start as friends, and the ones who last stay friends. It’s as strong as it can be in Pisces, and the affection is real and easy. In Aquarius you keep a part of your life that nobody else is invited into. You mention it lightly, so the person beside you may not know it matters until they’ve walked into it.`,
      `Jupiter directs your Venus in the Tropical chart and Saturn directs it in the Sidereal, so you see the best in someone and then keep count of whether they live up to it. You don’t tell them you’re counting. By the time you say you’re disappointed, you’ve been disappointed for a while.`,
    ],
  },
  {
    body: 'mars',
    tropical: 'You push against the way things are done.',
    sidereal: 'You climb, steadily, by doing the work better than anyone else.',
    together: worked('mars'),
  },
  {
    body: 'jupiter',
    tropical: 'You grow by getting the details right.',
    sidereal: 'You grow by being seen, and by thinking bigger.',
    together: [
      `You have large ideas and a small, strict editor. You want to make something people remember, and you hold it back over a fault nobody else can see. More of your best work is unfinished than unsuccessful.`,
      `Jupiter is in your 5th house, where you make things and enjoy yourself, and it works against the grain in Virgo and comfortably in Leo. You’re at your best with an audience and at your most critical just before you meet one. Praise helps for about an hour, and then you’re back at the part you’d change.`,
      `In both charts Jupiter answers to a planet in your 12th house, Mercury in one and the Sun in the other, so you work on things privately and for longer than you admit. The care shows in what you finish. The cost is that people don’t know what you can do, because you haven’t shown them.`,
    ],
  },
  {
    body: 'saturn',
    tropical: 'You take charge by changing the system.',
    sidereal: 'You take charge by carrying the weight.',
    together: [
      `You take responsibility before anyone offers it. You learn the rules thoroughly, keep them better than the people who wrote them, and then start changing them. It makes you hard to dismiss, because nobody can say you didn’t understand how it worked.`,
      `Saturn is in your 10th house and in its own sign in both charts, so work is where you’re most sure of yourself and where you’re hardest on yourself. In Capricorn you measure what you’ve carried. In Aquarius you measure what you’ve improved. A good year has to pass both tests, and you seldom give yourself one.`,
      `Mars stands with Saturn in both charts, so you’re driving with your foot on both pedals. You get a great deal done under strain and very little done without it. You finish what others drop, and you’re slow to notice when you’re tired.`,
    ],
  },
  {
    body: 'rahu',
    tropical: 'You’re drawn to mastery: the qualification, the proven method.',
    sidereal: 'You’re drawn to meaning: the bigger question, the far-off place.',
    together: [
      `You want something to believe in, and you want proof that it works. You take up a subject because it might explain everything, then study it as if there were an exam. You get further than most people do, and you stop believing sooner.`,
      `The North node is in your 9th house, the place of teachers, travel and belief, and it answers to Saturn in one chart and Jupiter in the other. You look for a teacher and argue with every one you find. The ones worth keeping are the ones who enjoy it.`,
    ],
  },
]

/** Free in this preview: the first three entries, and the first line of the next. Not ruled. */
export const FREE = 3

export interface Account { line: string; about: string; themes: { title: string; text: string[] }[] }

// Mercury's period to September 2036; the Moon's inside it, October 2026 to March 2028.
export const NOW = [
  `Until September 2036 you’re in a long Mercury chapter, and inside it, until March 2028, a shorter one that belongs to the Moon. Mercury is in the most private part of your chart, so this is a stretch of years when the important thinking happens before you tell anyone about it.`,
  `The Moon brings that thinking closer to home. You’re working out how you feel by talking, and you’re making a home out of a few conversations. You also step back from each one as soon as it settles, so the people in them can’t always tell whether you’re staying.`,
  `Pressure helps more than you’d like it to. Saturn leans on Mercury in this chart, and a deadline somebody else sets is often what gets an idea out of your head and into the room.`,
  `Which conversation do you keep coming back to, and does the other person know?`,
]

export const ACCOUNTS: Record<'tropical' | 'sidereal', Account> = {
  tropical: {
    line: 'You run on affection, and you’re built for work.',
    about: 'One of your two accounts, on its own terms: the zodiac measured from the seasons.',
    themes: [
      { title: 'The shape of you', text: [
        `Most of what you feel is warm, and most of what you do is demanding. Your Sun and Venus are in Pisces among your friends, and your Mars and Saturn are in Aquarius at the top of the chart, where your work is. You’re soft with people and strict with a job, and you’re happiest when the job is for the people.`,
        `Taurus was rising, so Venus leads, and Venus is as strong as it gets. You trust pleasure, loyalty and good company. They’re how you decide whether something is worth doing at all.`,
      ] },
      { title: 'You look after people by talking to them', text: paragraphs(EXAMPLE_TROPICAL_THEME) },
      { title: 'You argue with the method', text: [
        `You can’t leave a bad system alone. Mars and Saturn stand together in Aquarius, so you see how a thing should be run and you have the patience to rebuild it. Pluto squares them, and you treat a careless “that’s how we do it” as a challenge.`,
      ] },
    ],
  },
  sidereal: {
    line: 'You’re known by what you finish.',
    about: 'The other of your two accounts, on its own terms: the zodiac measured from the stars, read the Vedic way.',
    themes: [
      { title: 'The planet that leads you', text: [
        `Aries was rising, so Mars leads, and Mars is as strong as it can be, in Capricorn in your 10th house. You know who you are when you’re working on something hard. You don’t need it to be pleasant and you don’t need company. You need it to go somewhere.`,
        `Saturn stands beside Mars in its own sign, so the drive comes with patience. You take the long route on purpose, and you trust what you’ve earned over anything you’ve been given.`,
      ] },
      { title: 'What happens out of sight', text: [
        `Your Sun and Mercury are together in Pisces in your 12th house, the most private place in the chart. You do your thinking where nobody can watch it. Mercury is weak there, so the words come slowly, and people see a decision without having seen the doubt before it.`,
      ] },
      { title: 'The work nobody sees you do', text: [
        `Mercury also looks after the part of your life where problems get solved, and it does that from the same private place. The difficulties you work through alone tend to come good. You mention them afterwards, if you mention them, as though they’d been simple.`,
      ] },
    ],
  },
}
