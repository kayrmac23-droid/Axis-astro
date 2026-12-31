// lib/main-reading/examples.ts
//
// The main reading's four worked examples, all from EXAMPLE_BIRTH (Perth, 14
// March 1992), never an eval chart. They teach the reading more than the brief
// does, so main-reading-brief.test.ts holds each to the reading's own checks
// and finds every fact it cites in the engine's output. Between them: an entry
// about feeling, one about acting, one that opens on the person, and one whose
// sign is the same in both charts.
import { MAIN_BODY_NAME, type MainBody } from '@/lib/main-reading/bodies'

export interface MainExample {
  body:  MainBody
  text:  string
  /** The fact ids (facts.ts) the text rests on. */
  facts: string[]
}

export const MAIN_EXAMPLES: MainExample[] = [
  {
    body: 'moon',
    facts: ['moon.t.sign', 'moon.s.sign', 'moon.t.house', 'moon.s.house', 'moon.t.opposition-uranus', 'moon.t.opposition-neptune', 'moon.t.trine-pluto', 'moon.s.conjunction-ketu', 'moon.t.condition', 'moon.t.ruler', 'moon.s.ruler'],
    text: `Your Moon is in Cancer in one chart and Gemini in the other, so you feel things deeply and start explaining them almost straight away. You can describe a hurt clearly while you're still in the middle of it. People hear how calm you sound and assume you're over it, so you often get less comfort than you need, and you're left wondering why nobody noticed.

The Moon is in your 3rd house, and you look after people by keeping in touch. You check in, you remember what someone told you last time, and you ask the next question. You're as loyal as Cancer and as restless as Gemini, so you keep a lot of people close and give each of them a little at a time. Most of them feel well looked after. The one or two who want you to themselves feel rationed, and they're right.

You also go quiet without warning. Uranus sits opposite your Moon in the Tropical chart and Ketu sits beside it in the Sidereal, so a closeness you've been building for months can switch off in a day. It tends to happen when you've taken on too much of what other people feel, which you do easily, because Neptune is opposite your Moon as well. You still care about them while you're away. You rarely explain it, so they think they've done something wrong, and you come back as if there had been no gap.

In its own sign in the Tropical chart, your Moon answers to no other planet. In the Sidereal chart it answers to Mercury, which is weak in Pisces, so you trust what you feel and doubt the way you put it. The words come fast and you're seldom happy with them. You go back to a conversation to say it better, sometimes more than once, and you can be so busy correcting the wording that you miss that the other person understood you the first time.

The same mix makes you very good with other people's troubles. You care about the person and you're curious about the problem, so you ask the question that helps them work out what's wrong. Pluto supports your Moon in the Tropical chart, and you stay steady when someone tells you the worst of it. You're slower to do that for yourself: once you can explain a feeling, you tend to treat it as dealt with, and it comes back.`,
  },
  {
    body: 'mars',
    facts: ['mars.t.sign', 'mars.s.sign', 'mars.t.house', 'mars.s.house', 'mars.t.condition', 'mars.s.condition', 'mars.t.conjunction-saturn', 'mars.t.square-pluto', 'mars.s.ruler', 'mars.s.rules'],
    text: `Your Mars is in Aquarius in one chart and Capricorn in the other, so you want to rise and you want to do it your own way. You end up climbing inside organisations you keep arguing with. You earn trust by being the most reliable person there, then use it to change how things are done.

Mars is in your 10th house, and it's as strong as it can be in Capricorn and has no special standing in Aquarius. You're sure of where you're going and much less sure of being allowed to get there by your own route. You over-prepare for that argument. You arrive with the case already made, the objections already answered and a plan for doing it anyway, and people who would have said yes feel they've been handled.

You're slow to start and very hard to stop. Mars joins Saturn in the Tropical chart and stands in Saturn's own sign in the Sidereal, so you cut a job into steps, do them in order, and keep going after other people have lost interest. You like work that's long, difficult and badly organised, because you can see what it needs. You expect the people beside you to keep the same pace. You rarely tell them so until they've fallen behind, and by then you're annoyed.

You take opposition personally. Your rising sign belongs to Mars in the Sidereal chart, and Pluto squares Mars in the Tropical, so a challenge to your work feels like a challenge to you, and you push back harder than the moment needs. You argue about method, you press a point after you've won it, and you remember who was against you. You're usually fair about it later. The people who only saw the argument don't always find that out.

The hard part is the stretch before you have any authority, when you can see what's wrong and have to follow the method anyway. You get short-tempered, and you find it hard to hide. Once you're in charge, the same stubbornness makes you good at fixing things other people have given up on, and you're a better boss than you were an employee.`,
  },
  {
    body: 'mercury',
    facts: ['mercury.t.sign', 'mercury.s.sign', 'mercury.t.house', 'mercury.s.house', 'mercury.t.sextile-saturn', 'mercury.s.drishti-saturn', 'mercury.t.ruler', 'mercury.s.ruler'],
    text: `You know what you think before you can say why, and you say it anyway. With Mercury in Aries in one chart and Pisces in the other, you pick up an answer from tone, faces and half-finished sentences, then state it as fact. You're right often enough that people trust your guesses, and they get frustrated when you can't show how you got there.

Mercury is in your 12th house, and most of your thinking happens out of sight. You go quiet when you're working something out, and people take the silence for agreement, or for a lack of interest. Then you come back with a decision already made, and they wonder when they were going to be asked. You're surprised by that every time, because in your own head you've been discussing it with them for days.

Saturn leans on your Mercury in the Sidereal chart and helps it along in the Tropical, so you mind being wrong more than you let on, and you do something about it. You go back over what you said, find the steps afterwards and mend the weak ones. You do your best thinking in writing, where you can put the steps in before anyone asks for them. Your first spoken answer and your written one can be so different that people ask which of them you meant.

Mars directs your Mercury in the Tropical chart and Jupiter directs it in the Sidereal, so you fight hard over a detail and drop it the moment you see a larger point. It makes you good company in an argument and hard to finish one with. People who came to settle one small thing leave with a better idea and no answer. You do well beside someone who writes down what was decided, and you're more grateful for them than you remember to say.`,
  },
  {
    body: 'sun',
    facts: ['sun.t.sign', 'sun.s.sign', 'sun.t.house', 'sun.s.house', 'sun.t.ruler', 'sun.s.ruler', 'sun.t.trine-pluto', 'sun.s.drishti-saturn'],
    text: `You're generous in a group and hard to know in it. Your Sun is in Pisces in both charts, in the 11th house in one and the 12th in the other, so you turn up, help out and keep most of yourself private. People count you as a friend and couldn't say much about your life, and you usually notice that before they do.

The planet your Sun answers to is Jupiter, and Jupiter is in Virgo in the Tropical chart and Leo in the Sidereal. You're modest about what you do and you'd like it noticed. You play down your part when someone thanks you, and you're hurt when nobody does. You seldom mention it, so the people who could put it right don't know there's anything to put right.

You're tougher than you look. Pluto supports your Sun in the Tropical chart and Saturn bears down on it in the Sidereal, so criticism lands hard and you carry on anyway, often without telling anyone it landed. People who've only seen you being kind to a room tend to underestimate you, and you let them, because it leaves you free to get on with things.`,
  },
]

/** What the writer receives: the instruction outside the fence, then the entries fenced. */
export const MAIN_EXAMPLES_BLOCK = `Four worked entries follow, written for a different person from the one you are reading. Take the method, leave the facts: one point to a paragraph, the evidence in a clause, the rest about the reader. Give your own entries their own openings and closes.

<worked_examples>
${MAIN_EXAMPLES.map(e => `## ${MAIN_BODY_NAME[e.body]}\n\n${e.text}`).join('\n\n')}
</worked_examples>

Every placement in your reading comes from this reader's own <chart_facts> and <plan>.`
