// lib/sample-reading.ts
//
// The sample reading, written by hand on a test birth: 2 November 1987, 06:15,
// Chicago. It is nobody's chart. Sam, in the reading of two people, is made up:
// 9 August 1985, 13:05, Boston. /sample renders this with the components a real
// reading uses, and says on the page that it is a sample.
import type { Chapter } from './chapters'

export const SAMPLE_BIRTH = { year: 1987, month: 11, day: 2, hour: 6, minute: 15, latitude: 41.8781, longitude: -87.6298, timezone: -6 }
export const SAMPLE_OTHER = { year: 1985, month: 8, day: 9, hour: 13, minute: 5, latitude: 42.3601, longitude: -71.0589, timezone: -4 }
export const SAMPLE_OTHER_NAME = 'Sam'

export const SAMPLE_LINE = `You’re the last to say yes and the last to leave.`

export const SAMPLE_OPENING = [
  `You walk into a room that’s already mid-conversation and it changes a little. You haven’t said anything. Someone glances up, someone finishes their sentence more carefully than they started it, and you’ve noticed both before your bag is on the floor. Then you spend ten minutes working out what’s fair.`,
  `There are two accounts of you in this reading, and you’ve just met them. In the Tropical account you’re all depth and current: you feel a thing completely, you want it completely, and it shows on your face whether you like it or not. In the Sidereal account you’re a measurer. You weigh, you check, you build slowly, and you’d sooner be accurate than first. Read both descriptions to someone who’s known you for years and they don’t pick one. They say yes, and then they tell you about an evening when you were both inside half an hour.`,
  `What follows is how the two of them get on: where one starts a thing and the other finishes it, where they take turns, where they get in each other’s way, and what all of that is like from the inside. One thing to know before you begin, because it runs the whole way through. Most of what they do together, they do before you’ve said a word.`,
]

export const SAMPLE_CHAPTERS: Chapter[] = [
  {
    bodies: [`asc`], heading: `The look, then the careful sentence`,
    tropical: `You arrive with weight, and people feel you before you speak.`,
    sidereal: `You arrive measuring. You read the room and look for what’s fair.`,
    paragraphs: [
      `A friend’s kitchen, in the middle of a family argument. You come through the door and it goes quiet, because of the way you look at people when something’s wrong: steadily, for a beat longer than is comfortable, with your whole attention in it. You aren’t trying to stop the argument, and you’ve stopped it anyway. Then, into the quiet, you ask a small fair question, somebody answers it, and people sit down again.`,
      `That’s the two of you arriving. The look is your Tropical account and the question is your Sidereal one, and that’s usually the order they come through the door. The look does something the question can’t do: it makes everyone stop performing. The question does something the look can’t do: it gives them somewhere to go. With only the first you’d be frightening. With only the second you’d be pleasant, and easy to talk over. The pair is why people put you in the middle of things, and why they call you before the difficult lunch as well as after it.`,
      `They interfere with each other too. Because the look gets there first, the careful sentence lands heavier than you meant it. You say “I think there are two sides to this”, which is about the mildest thing a person can say, and someone hears a verdict. You ask a colleague how a piece of work is going, out of plain interest, and watch them begin to defend it. You were measuring, and they were being looked at. The mildness is real and so is the force, and other people get them in one parcel.`,
      `You know this about yourself, so the measuring side gets to work on it. You soften the opening, you smile a little sooner than you feel like it, and you put “it might just be me” in front of something you’re certain of. And the people who know you watch your face while you say it, since your face has already told them. You end up having been careful and having been read, both at once.`,
      `Someone meeting you for the first time gets both, though they rarely get both at once. You’re taking them in whole, and you’re also working out what they’d like the next ten minutes to be. Ask two people who met you at the same party and you can get two descriptions without an adjective in common. One says you were lovely, so easy, and the other says they felt slightly X-rayed. Each of them met you; it depends which of you got to them first.`,
      `Small talk is where it shows most. You’re good at the fairness of it, the turn-taking, making sure the quiet one gets asked something. The lightness is harder. You ask how someone’s holiday was and you actually want to know, and there’s a small pause while they work out whether they’re allowed to tell you. Some people step back from that. Others tell you, over by the coats, something they haven’t told anyone, and go home wondering how it happened.`,
    ],
    keep: `Even your “I’m fine” arrives with weight, and then you ask how everyone else is.`,
    source: {
      bodies: [`asc`], label: `Rising sign`,
      tropical: { facts: [`6° Scorpio rising`], says: `You arrive with weight.` },
      sidereal: { facts: [`13° Libra rising`], says: `You arrive measuring.` },
      together: `The look makes everyone stop performing. The question gives them somewhere to go.`, notes: [],
    },
  },
  {
    bodies: [`mars`, `venus`], heading: `You go quiet when you want something`,
    tropical: `You want with your whole body, and you don’t announce it.`,
    sidereal: `You work out of sight, fixing things nobody asked you to fix.`,
    paragraphs: [
      `The Tropical one of you wants things fiercely: a person, a role, a particular house on a particular street. You don’t mention it. Over some weeks you become the one it would make sense to give it to. The Sidereal one can’t walk past a crooked thing. You see the loose handle, or the wrong total at the bottom of somebody else’s page, and you put it right and say nothing, because it hardly seems worth saying.`,
      `When they share a life, the wanting borrows the fixing. You’d like someone to notice you, so you sort out the thing they’ve been complaining about. You’re hurt by a friend, so you’re extremely helpful at their party. You want to be asked to run the project, so you quietly correct the project’s numbers until it can’t run without you. It looks like generosity, and it is generous. It’s also a question, and you’re the only one who knows you’ve asked it.`,
      `So people thank you and get on with their evening, which is a perfectly good response to a favour and a terrible response to a question. You’ve said it as clearly as you know how, in the language you speak best, and they’ve answered “oh, you didn’t have to do that”. Something in you closes. You wouldn’t call it anger, because what would you be angry about? They said thank you.`,
      `It comes out three days later, sideways, as a remark about how somebody loads the dishwasher. The remark is accurate, because the fixing side has lent its eye for detail to the grievance. You’re rarely unfair when you’re cross; you’re specific. You know exactly what was wrong with the way it was done, you say so in a reasonable voice, and the other person can feel heat coming off a sentence that has no heat in it.`,
      `There’s a quieter cost as well. Put enough care into somebody else’s shelf and the wanting gets tired, since it’s been busy all day, and by evening it feels as if something has been done about it when nothing has. You can carry a wish around for a long time like that, feeding it on errands.`,
      `When the two of them pull the same way, it’s something to see. The wanting doesn’t run out of fuel and the checking won’t let it be sloppy, so you go after a thing for a very long time with enormous care. You learn the whole subject, and you’re still there after the louder people have wandered off. Someone gives you the thing in the end and says they had no idea you wanted it, and you realise you never told them, and that you’re a little proud of that.`,
    ],
    keep: `The surest sign that you want something is that you’ve stopped mentioning it.`,
    source: {
      bodies: [`mars`, `venus`], label: `Mars and Venus`,
      tropical: { facts: [`Mars in Libra, Venus in Scorpio`, `each in the other’s sign`], says: `What you want and what you do about it feed each other, out of view.` },
      sidereal: { facts: [`Mars in Virgo, Venus in Scorpio`, `no exchange · Mars answers to Mercury`], says: `Your effort goes into checking and mending, out of view.` },
      together: `The wanting borrows the fixing.`, notes: [`Mars is in the 12th house in both charts because the rising sign moves back one sign when Mars does.`],
    },
  },
  {
    bodies: [`sun`], heading: `You commit completely, eventually`,
    tropical: `You don’t do halfway. Once you’re in, all of you is in.`,
    sidereal: `You don’t decide until the scales stop moving.`,
    paragraphs: [
      `Someone asks you to choose a restaurant and you say you don’t mind. You do mind. You’ve also thought about who can’t eat what, who’s paying, whose turn it was last time, and whether naming the place you want would tip it. That’s a small thing and it takes you four seconds. Now make it a city, or a person, or whether to stay in a job, and run the same process for a year.`,
      `It takes that long because the two of you have struck a bargain. The Tropical one can’t do anything by halves. When you’re in, you rebuild your life around the decision instead of adding it on. The Sidereal one knows this, and so insists on being sure. Trying a thing on and putting it back isn’t really a setting you have, so the choosing has to be done before you put it on.`,
      `Each of them makes the other worse. The more thoroughly you’re going to commit, the more there is to weigh. The longer you weigh it, the bigger it gets, until a decision that was about an apartment has become a decision about who you are. People around you see none of this. They see somebody being vague. They ask if you’ve thought any more about it and you say “a bit”, when you’ve thought about nothing else since March.`,
      `Then it’s done. There’s rarely a moment. You notice one morning that you’ve stopped arguing, by lunch you’ve told people, and by the weekend you’ve started. To them it’s sudden. They’ve had months of “I’m not sure” and then a person with boxes. You’re baffled that they’re surprised. From where you stand it was the slowest thing you’ve ever done.`,
      `One version of this costs you, and it’s easy to miss. The weighing side listens to the room. It can’t help it: other people’s preferences go on the scales along with yours, and theirs are easier to hear, because they’ve said them. So now and then the scales settle on an answer that belongs to somebody else. And the rest of you, which doesn’t know how to do a thing at half strength, goes and gives its whole heart to it. You can be a long way into something like that, loyal and excellent at it, before it occurs to you that you were being polite.`,
      `When the answer is your own, the bargain pays out. You don’t wobble at the first bad week, because you’ve already met the bad week: it was on the scales in February with everything else. The question is closed, and you’re simply there, doing it, with your whole weight, which after a year of weighing is very restful.`,
    ],
    keep: `When the answer was yours, you don’t explain it. When it was theirs, you have very good reasons.`,
    source: {
      bodies: [`sun`], label: `Sun`,
      tropical: { facts: [`9° Scorpio`, `1st house · with Pluto and your rising sign`], says: `You don’t do halfway.` },
      sidereal: { facts: [`15° Libra`, `1st house · debilitated, with its strength lent back by Mars`], says: `You don’t decide until the scales stop moving.` },
      together: `You’re the last to say yes and the last to leave.`, notes: [`The house numbers match only because the rising sign moves too.`],
    },
  },
  {
    bodies: [`mercury`], heading: `Your best answer arrives the next morning`,
    tropical: `You hear what people leave out, and turn it over in private.`,
    sidereal: `You think in drafts, and people can watch you do it.`,
    paragraphs: [
      `Somebody tells you a plan over coffee and you know within a minute that they don’t want to do it. It’s in what they skip. You have an ear for the gap in a sentence and it’s quick; you’ve got the answer before they’ve finished the question. Then they ask what you think, and you say “let me think about it”.`,
      `You aren’t stalling. You have two speeds and they don’t run together. The Tropical one takes everything in at once and can’t immediately say how. The Sidereal one won’t hand over a sentence until it’s been checked for fairness, for tone, and for whether it could be taken the wrong way. So there’s a gap, often about a night long, between knowing and saying. What comes out at the far end of it is very good: it’s the message that gets forwarded, and the one paragraph everybody ends up using.`,
      `The trouble is what happens in the gap. As far as the other person can tell, you’ve said nothing, and they fill that in. They decide you didn’t notice, or you don’t agree, or you don’t care enough to have a view. Meanwhile you’ve noticed, you have a view, and you’re on the third draft of it. By the time it arrives they’ve made the decision, or had the argument with someone else, and your careful, kind, correct answer lands on a conversation that’s already over.`,
      `And because you knew at the time, you tend to own up to it in an odd way. “I did wonder about that on Tuesday.” You mean it as sympathy. It sounds as if you watched them walk into a door.`,
      `The drafts aren’t only for other people. Something you said at dinner comes back in the shower, gets taken apart, and gets put together better, for nobody. It’s tiring, and it’s also how you come to know what you believe. You’ve usually found out by writing it down for somebody else.`,
      `When the two speeds do line up, it’s because someone has given you room. You’re walking, or driving, or drying the dishes while they wash, so nobody’s looking at you, and the quick one speaks before the careful one can get hold of it. It comes out unpolished. The person beside you goes quiet for a bit, because it was exactly right, and you immediately wish you’d put it better.`,
    ],
    keep: `You know at once, and you say so on Wednesday.`,
    source: {
      bodies: [`mercury`], label: `Mercury`,
      tropical: { facts: [`28° Libra, retrograde`, `12th house · Neptune sextile your Sun`], says: `You turn it over in private.` },
      sidereal: { facts: [`5° Libra, retrograde`, `1st house · friend’s sign`], says: `You think in drafts, in plain sight.` },
      together: `You know at once, and you say so on Wednesday.`, notes: [],
    },
  },
  {
    bodies: [`venus`], heading: `You test people you’ve already decided to keep`,
    tropical: `You love hard, and you push on it to see if it holds.`,
    sidereal: `You love by staying: the same people, the same promise, for years.`,
    paragraphs: [
      `The list of people you’d drop everything for is short, and it doesn’t change much. You turn up for them, and you remember which week is the hard one. You’re still in touch with someone from a place you shared, or a team that broke up, long after everyone else let it lapse, and you don’t think of that as effort. It’s what the word “friend” is for.`,
      `Those are also the people you test. You go a little cool, to see if they come and find you. You say “no, you go, honestly” and watch whether they go. You pick at something small, on an evening when everything’s fine, to feel whether the floor holds. You don’t do it to people you’re unsure of. With them you’re charming.`,
      `The two of you are working on different questions. The Sidereal one has settled it: these are my people, and that’s that. The Tropical one isn’t asking about your side at all. It wants to know about theirs, and it doesn’t trust an answer that was easy to give. So you can be completely certain of someone and still need them to prove it, in the same evening, and each half looks unreasonable from where the other’s standing.`,
      `On the receiving end it’s confusing. They have years of you turning up, and then they have a Thursday when you’re distant and say nothing’s wrong. If they pass, they often don’t know there was a test. If they fail, you don’t tell them; you write it down somewhere inside, and you stay, and that’s the part that hurts you. The staying side doesn’t leave, so the marks mount up with nowhere to go, and you can find yourself very loyal to someone you’re also quietly furious with.`,
      `You’re on the receiving end of it yourself, too. The one who stays can’t see what all the poking is for. You had a perfectly good evening and you put a pin in it. And the one who pokes can’t see how anybody sleeps without knowing. You can lie there after a dinner that went well, going over the one moment when they looked at the clock.`,
      `At its best it means that you don’t love anyone by accident. The ones who come and find you, who say “you’ve gone quiet, what is it?” and sit down, get all of you, and they get it for good. You’re funny with them, and you cook the thing their grandmother made, from memory. You spend money on them that you’d talk yourself out of spending on your own coat.`,
    ],
    keep: `You feel rich when someone you love needs it and it’s there.`,
    source: {
      bodies: [`venus`], label: `Venus`,
      tropical: { facts: [`28° Scorpio`, `1st house · in detriment`], says: `You love hard, and you push on it.` },
      sidereal: { facts: [`4° Scorpio`, `2nd house · with Saturn · rules your chart`], says: `You love by staying.` },
      together: `You test people you’ve already decided to keep.`, notes: [],
    },
  },
  {
    bodies: [`rahu`], heading: `You read the message five times`,
    tropical: `You hear what isn’t said, and sometimes you hear what isn’t there.`,
    sidereal: `You check it, and then you check it again.`,
    paragraphs: [
      `It says “sounds good, talk soon”. You read it standing up. Then you read it sitting down. The full stop looks different the second time. By the third you know the tone, by the fourth you know what’s behind the tone, and by the fifth you’ve got a small film of the whole next month, with dialogue.`,
      `The Tropical one wrote the film. It has a gift for what people leave out, and it also has a hunger, and when those two get going together it hears things that nobody left out, because nobody thought them. The Sidereal one is fact-checking as it goes. It counts the words, compares this message with the one from Thursday, notices the missing question mark and enters it in evidence. You’d think a checker would calm a dreamer down. What it does, most evenings, is give the dream footnotes.`,
      `So you end up with something that has the force of a feeling and the paperwork of a fact, and that’s why it’s so hard to talk you out of. A friend says “they’re probably just busy”. You’ve already considered it. You can explain, quite reasonably, why it doesn’t fit.`,
      `It works on good news too. A new person, a new project, a town you saw once from a train: by the weekend you’ve lived in it for years, and the checking half has found a surprising amount of support for it. You fall for the version with the details filled in. Then the actual one turns up, late, talking about parking, and for about a week you’re polite to it while you get over the other one.`,
      `Point the same pair at something that isn’t a person and they’re very good at the job. The dreamer sees what a thing could be, and the checker won’t let it stay vague. You can stand in an empty room and describe the finished one down to the light switches, and be right. A room doesn’t mind being imagined. People do, a little. They like to be asked.`,
    ],
    keep: `You’ve had the whole conversation already, and they’ve only said “sounds good”.`,
    source: {
      bodies: [`rahu`], label: `North node`,
      tropical: { facts: [`1° Aries`, `6th house · Neptune squares it`], says: `An appetite that hears more than was said.` },
      sidereal: { facts: [`8° Pisces`, `6th house · with your Moon · Mars looks at it`], says: `An appetite with a checker’s eye on it.` },
      together: `The dream comes with footnotes.`, notes: [`The house numbers match only because the rising sign moves too.`],
    },
  },
  {
    bodies: [`moon`], heading: `You make things, and you mend things`,
    tropical: `Your feelings go into people, and into what you make.`,
    sidereal: `Your feelings go into whatever’s broken and needs you.`,
    paragraphs: [
      `Give you a free Sunday and a good mood and something gets made. A meal that’s too big, a song, a painted shelf, a long message that’s really a letter. That’s your Tropical account at its happiest. Your feelings don’t sit still inside you. They go into your hands and come out as something you can give to somebody, and you like yourself a good deal while it’s happening.`,
      `Give you somebody else’s bad Monday and it’s your Sidereal account that gets up from the table, and your feelings do something else. This time they go steady: the pulse of the room goes up and yours comes down. You find the list, call the person and make the tea, and you’re kind in short sentences. You like yourself then as well.`,
      `These are two ways of loving the world, and there’s one supply of feeling for both. So they take turns, and the turns aren’t fair. A broken thing is louder than an unmade one. The half-finished song has never once called you at work. So the mending goes first, for good reasons, each time, and the making gets whatever’s left on Sunday night, and some weeks what’s left is an hour on the couch with your phone in your hand.`,
      `Then comes a quiet stretch with nothing to fix. You’d think the making would rush in, and often it doesn’t. You feel oddly flat, a little unemployed. You tidy a drawer, then you text three people to ask how they are, and part of you is hoping that one of them has something for you to do. You’ve got used to finding out that you matter by being needed, and a peaceful week doesn’t tell you.`,
      `The making has an appetite of its own. One good evening and you’d like ten of them. One thing finished and you’ve started three. You run hot, then you run out, and when you run out you go looking for someone to look after, because that at least you can do tired.`,
      `What the two of them do best, they do in one go. Someone you love is having a bad time, and you don’t send a card; you draw one. You find the photograph and get it framed. You mend the strap on the bag they won’t throw away, and you do it in better thread than it came with. For as long as that takes, making and mending have stopped competing. People keep those things for years.`,
    ],
    keep: `You’re calm in other people’s storms, and restless in your own good weather.`,
    source: {
      bodies: [`moon`], label: `Moon`,
      tropical: { facts: [`29° Pisces`, `5th house · trine Venus`], says: `Your feelings go into people and into what you make.` },
      sidereal: { facts: [`5° Pisces`, `6th house · with Jupiter · Mars looks at it`], says: `Your feelings go into whatever needs you.` },
      together: `There’s one supply of feeling, and they take turns with it.`, notes: [],
    },
  },
  {
    bodies: [`moon`], heading: `You’re over it by morning, and it takes you years`,
    tropical: `Your weather changes fast, and you feel it before you know why.`,
    sidereal: `You get over things slowly, and you don’t say so.`,
    paragraphs: [
      `You’re fine at lunch. At three someone cancels, or a room is colder than you expected, or nothing happens at all, and the whole day changes colour. You’ve reacted before you’ve worked out what you’re reacting to. By the next morning it’s gone, somebody asks if you’re feeling better, and for a second you don’t know what they mean.`,
      `That’s your Tropical account. The feeling comes all at once, at full strength, and then it goes. Your Sidereal account keeps a different calendar. A friend lets you down, you’re very good about it, and a long time later you’re peeling an orange and discover that you’ve finally stopped minding. Or that you haven’t.`,
      `Living with both means that you’re often wrong about what’s bothering you. The quick one is so convincing. You’re sure it’s the cancelled dinner, and it’s a good strong feeling, so you treat it as the whole story. You’re short with someone, you go for a walk, it passes, and you think that was that. Meanwhile the slow one has noted that this is the third cancelled dinner, and has begun, without telling you, to move the friendship to another drawer.`,
      `It confuses other people from the opposite direction. They see the afternoon storms and decide that you’re changeable. Then they find out that you still feel exactly what you’ve always felt about a teacher, a street, a person who was kind to you once in an airport. You change every day about small things and hardly ever about large ones, and people meet the small things first.`,
      `Together they make you good company in a long trouble. The quick one gets there first, already upset on the other person’s behalf, with its coat still on. The slow one is still there in the second year, when everyone else has stopped asking. People remember who asked in the second year.`,
    ],
    keep: `The storm is gone by breakfast. The weather report takes you four years.`,
    source: {
      bodies: [`moon`], label: `Moon`,
      tropical: { facts: [`29° Pisces`, `square Uranus`], says: `The feeling comes all at once, and goes.` },
      sidereal: { facts: [`5° Pisces`, `in Uttara Bhadrapada`], says: `The feeling is carried a long way.` },
      together: `The storm is gone by breakfast. The weather report takes you four years.`, notes: [],
    },
  },
  {
    bodies: [`saturn`], heading: `You keep your word to everyone except yourself`,
    tropical: `You build on conviction, in bursts, and change the plan halfway.`,
    sidereal: `You build slowly, a little at a time, and your word is binding.`,
    paragraphs: [
      `When you say “leave it with me”, people stop worrying. They’re right to. You do the thing, on the day, properly, and you’d sooner lose sleep than be the reason something fell through. You don’t promise easily, and people who’ve noticed that treat your yes as a kind of currency.`,
      `Now the promises you make to you. The morning routine that lasted nine days. The system for the paperwork, which was a good system. The plan to put something aside for the thing you actually want, which you believed in, hard, until you believed in a different one. You’re disciplined and you’re erratic, and people who’ve met one half don’t believe in the other.`,
      `The line between them is surprisingly clean. When somebody’s relying on you, the Sidereal one has the job, and it’s steady: small amounts, every month, no drama. When it’s only you, the Tropical one gets it, and that one runs on conviction. It has to believe in a thing to do it. On the days it believes, it does a month’s work in a weekend, by a method nobody taught it. On the days it doesn’t, there’s no habit there to carry the thing along.`,
      `They get in each other’s way in the middle. The steady one looks at the bursts and sees waste, so even what you build well feels provisional, as if someone might come and ask for it back. The restless one looks at the steady payments and sees a life that’s been spoken for. You buy the careful version of the thing, and then you spend a year looking at the other one.`,
      `They also cover for each other, more often than you notice. The steady one keeps a roof over the experiments. The restless one finds the odd arrangement, the sideline, the skill nobody in your family thought would pay. With only the first you’d be secure and a bit grey. With only the second you’d have three brilliant beginnings. With both, you build peculiar things and they stay up.`,
      `You already have exactly the person you need for your own plans. Other people tell you what it’s like to be able to rely on somebody completely, so you know what you’re missing. The steady one is right there, and it’s waiting for you to be one of the people who asked.`,
    ],
    keep: `Everyone can count on you, and you’re not on the list.`,
    source: {
      bodies: [`saturn`], label: `Saturn`,
      tropical: { facts: [`18° Sagittarius`, `2nd house · beside Uranus`], says: `You build in bursts, on conviction.` },
      sidereal: { facts: [`25° Scorpio`, `2nd house · with Venus, a Raja Yoga`], says: `You build a little at a time, and it holds.` },
      together: `Other people get the steady one. You get the bursts.`, notes: [`The house numbers match only because the rising sign moves too.`],
    },
  },
  {
    bodies: [`jupiter`], heading: `You don’t ask, and help comes anyway`,
    tropical: `You’re reaching for something bigger, and you keep quiet about it.`,
    sidereal: `Something decent keeps turning up, through your work and your friends.`,
    paragraphs: [
      `You’re bad at asking. You carry the couch up the stairs on your own and mention it afterwards. When you do ask, you ask so lightly that people can miss it: “no rush”, “only if you’re passing”, “it’s honestly fine”. Then you go home and do it yourself, and you’re not even cross, because you know you didn’t really ask.`,
      `And still, things arrive. Someone you used to work with puts your name forward for something you hadn’t told anyone you wanted. A door that closed in spring turns out, in autumn, to have been left on the latch. It’s rarely the first try and it’s rarely the front door. It comes through work you’ve already done and people who’ve watched you do it.`,
      `You could call that luck, and you do. But look at what the two of them have arranged. The Tropical one wants something larger than the life you’ve got, and says so to no one. The Sidereal one is useful every day of the week, and the usefulness has been walking around behind your back making friends. So the wish goes unspoken and gets granted, now and then, by people acting on a guess.`,
      `It’s a lovely arrangement with a flaw in it. Each time help turns up unasked, it proves to you that you needn’t have asked. The luck protects the silence. So you don’t find out how many people would have said yes in April. You don’t find out what you’d have been given if you’d named the thing.`,
      `You notice it most when somebody asks you outright. “What would you like?” It’s a kind question, and it goes through you like a draught. The wish stands up at once. The useful one says “oh, I’m easy”, and starts clearing the plates.`,
      `The pull between them is strongest when you’re good at something. The larger wish gets impatient then. It wants a bigger room, and it wants your name on the door. And the one who works out of sight gets shy at exactly the same moment, and finds a small fault to go and fix. You can be standing at the edge of what you want with a screwdriver in your hand.`,
    ],
    keep: `People guess what you want, and they guess small, because you’ve told them all you’re fine.`,
    source: {
      bodies: [`jupiter`], label: `Jupiter`,
      tropical: { facts: [`22° Aries, retrograde`, `6th house · opposite Mars`], says: `You reach for something bigger, and Mars keeps it quiet.` },
      sidereal: { facts: [`29° Pisces, retrograde`, `6th house · own sign · looks at Venus`], says: `Something decent keeps turning up.` },
      together: `The luck protects the silence.`, notes: [`The house numbers match only because the rising sign moves too.`],
    },
  },
  {
    bodies: [], heading: `Two kinds of silence`,
    tropical: `You go quiet because you want something, and it shows.`,
    sidereal: `You go quiet because the answer isn’t finished.`,
    paragraphs: [
      `The same thing keeps happening in these pages. You go quiet. You go quiet when you want something, when you’re deciding, when you’re hurt, when you’ve seen what’s wrong, and when you could do with a hand.`,
      `From outside it’s one silence, and people who love you have learned to wait it out. From inside it’s two, and they feel quite different. The Tropical one is hot. You’re full of something, you can feel it in your face, and you’ve shut your mouth because the moment you say it, it’s real and somebody can say no. The Sidereal one is cool. You aren’t holding anything back. You don’t have the answer yet, you’re turning the thing over, and talking would only knock the scales.`,
      `They need opposite things from the people around you, which is why people so often get it wrong. The hot one wants to be found. Leave it alone and it turns into a test, then a mark against them, then a remark about the dishwasher. The cool one wants to be left alone. Go in after it with “what’s the matter?” and you make up an answer to be polite, and then you’re stuck with it.`,
      `Nobody else can tell them apart, because they look the same on you: the same steady face, the same “I’m just thinking”. You swap the labels, too. You say you’re still deciding about something you decided weeks ago, because deciding sounds so much more reasonable than wanting. And you let people think you’re upset when you’re only undecided, because at least that gets you the evening to yourself.`,
      `You know, though. There’s a moment at the start, before your face goes still, when you know exactly which it is. It’s quick, and it’s easy to step over. The days that go well tend to be the ones when you catch it and say one short thing out loud. “I want this.” Or: “I don’t know yet.”`,
    ],
    question: `When you go quiet, which of the two is it?`,
    
  },
]

export interface Account {
  heading: string
  note: string
  sections: { bodies: string[]; heading: string; paragraphs: string[] }[]
}

export const SAMPLE_TROPICAL: Account = {
  heading: `You live at full depth, and it shows.`,
  note: `One of your two accounts, on its own terms, with the zodiac measured from the seasons. Here the astrology is in the sentences, so you can see where each thing comes from.`,
  sections: [
    { bodies: [`asc`], heading: `How you’re built`, paragraphs: [
      `You live from the inside out, and you live there at full strength. What you want and what you do keep feeding each other out of view, and the intensity shows in your face and your shoulders whether you mean it to or not. Everything else in this account grows from that.`,
      `You were born a few minutes before sunrise, with the Sun still under the horizon, so the Moon leads your chart. Feeling steers you more than ambition does. Venus is the planet that gives to you most reliably, and your Moon has an easy line to it: affection, pleasure, the people you love, the things you make. When life goes well for you, it goes well there first.`,
      `Scorpio was rising, so Mars speaks for you, and Mars is tucked away in the part of the chart that nobody sees. You act by wanting, and the wanting works in private. People meet the result before they’ve seen you decide.`,
      `Follow each planet to the one that rules its sign, keep going, and every path in your chart ends in the same place. Venus is in Scorpio, which belongs to Mars. Mars is in Libra, which belongs to Venus. So what you want and what you do about it hand control back and forth, with nothing outside them to settle an argument. When they agree, you’re hard to stop. When they don’t, there’s nobody else in the chart to break the tie.`,
      `The weight falls on Water: the Sun, the Moon and Venus are all in water signs, and none of the seven traditional planets is in an earth one. What doesn’t come by default is the scaffolding, the filing and the routine that keeps a week upright. You can build it. You build it on purpose each time, because it doesn’t build itself.`,
    ] },
    { bodies: [`sun`], heading: `People feel you before you speak`, paragraphs: [
      `You open the door to a meeting that’s already started and two people look up mid-sentence. You haven’t done anything. Your rising sign, your Sun and Pluto all stand together in Scorpio, so who you are, the urge to strip a thing down to what matters, and the body you walk in with arrive as one piece.`,
      `The Sun carries your purpose and Pluto takes it all the way down to the root, so you can’t do the things that matter halfway. You don’t redecorate a life; you rebuild it. The change starts in you and spreads to whatever’s around you, and people notice that a room is different once you’ve been in it for a while.`,
      `The softer half is Neptune, which has an easy line to both your Sun and your rising sign. It gives you an ear for what isn’t being said. A colleague says the project’s fine and you hear the tightness in it. Neptune is in Capricorn, so the gift is a practical one: you use what you heard to say the thing that lands.`,
      `Switching off is harder. You try for light conversation at a party and it comes out a shade too focused, and the person you’re talking to feels studied. Someone close to you says you’re doing the look again when you thought your face was blank. Pluto turns plain attention into pressure without asking you first. You don’t get to be overlooked, even on the days you’d like to be.`,
      `When a group is stuck, you’re the one who names what everyone’s avoiding, and the work moves again.`,
    ] },
    { bodies: [`mars`, `venus`], heading: `Desire and anger run on the same wire`, paragraphs: [
      `What you love and what you fight for keep turning into each other. An argument with someone you love ends in closeness, and a closeness that goes on too long starts an argument. The rival becomes the person you most want to impress. You don’t keep romance and rivalry in separate boxes, because in your chart Venus and Mars have swapped signs, and they share one.`,
      `When you want something, Mars goes after it on Venus’s behalf. When you’re angry, Venus colours the anger with longing, so your fights are nearly always about being loved properly. Venus stands right at the front of the chart, so what you secretly want shows on your face. Mars stands out of sight, so what you’re doing about it doesn’t. You want the role and you don’t say so; you become the person it has to go to. You want someone, and you arrange to be where they are.`,
      `Neither planet is comfortable, since each is in the sign opposite its own. Venus in Scorpio loves possessively, and tests whether love survives being pushed. Mars in Libra fights through tone and withdrawal, and hates to be seen starting it. So the drive comes out sideways: the cutting remark, the grievance you nurse without naming, the quiet sabotage of a thing you said you wanted. When you trip yourself up, it’s usually a want you haven’t owned.`,
      `Mars has a better side here. In a chart led by the Moon it’s the more useful of the two hard planets, and your anger, once you can see it, is clean. It cuts through, it protects, and it gets things finished. When your wanting and your doing point the same way they power each other, and you go after what you love with a force that doesn’t run down.`,
      `It’s like two people sharing one steering wheel at night with the headlights off. Neither one is quite in charge, and the car still moves fast.`,
    ] },
    { bodies: [`moon`], heading: `Your feelings pour into people, and into what you make`, paragraphs: [
      `Your Moon stands at the very end of Pisces and carries the whole of the sign: porous, imaginative, tender, without hard edges. It lives in the part of your chart that’s made for play, for children and romance and anything done for its own pleasure. Since the Moon leads the whole chart, you’re led from there.`,
      `Its easy line to Venus is the best thing you have. Feeling turns into affection without effort. You love warmly, and you’re good at it. You’re the adult who gets down on the floor with the kids and stays there. When you paint or write or cook on a Sunday afternoon, the mood of your week goes into it and comes out finished.`,
      `Just over the line in Aries sits the north node, which is appetite. It wants more, and it isn’t sure of what. One good evening makes you want ten. Neptune leans on it from the side, so what you reach for is partly invented at times: you read a message from someone you care about four or five times, and each reading adds a layer the sender didn’t put there.`,
      `Uranus is at odds with the Moon as well, and that’s where the swings come from. Your mood is good for a week and then drops in an afternoon. A plan for the weekend falls through and the whole weather goes with it.`,
      `You’re a tide pool at the very edge of the sea, filled by every wave and never quite full. People feel more alive near you, and the things you make carry feeling the way a voice does. Left unwatched, the appetite goes looking for the next high after the last one has stopped feeding you.`,
    ] },
    { bodies: [`mercury`], heading: `You argue it out where nobody can see`, paragraphs: [
      `Mercury is in Libra, out of sight and moving backwards, so you think fairly, you think privately, and you think twice. You leave a conversation with a courteous answer and work on the actual one all the way home.`,
      `Jupiter stands across from it, wide and confident, so there’s a second voice in the room. It likes the leap. It says “let’s just do it” on a Friday, and by Sunday Mercury has found the good points on the other side. You can talk yourself into a thing and out of it again without anybody knowing there was a debate. What people see is the change of mind.`,
      `The upside is that you’re very hard to shock. Whatever position someone brings you, you’ve already heard it argued in your own head, usually by you, and quite well. So the delicate things come your way: the promise somebody regrets, the friend they don’t know how to tell. You can hold both sides of it without needing one of them to lose.`,
    ] },
    { bodies: [`saturn`], heading: `You build on conviction`, paragraphs: [
      `Saturn is the harder planet in a chart led by the Moon, and yours stands beside Uranus where your sense of security lives. Saturn wants to save, limit and secure. Uranus wants to break the pattern and try something else. So your footing feels scarce and changeable at the same time, and you don’t quite treat it as finished.`,
      `Both are in Sagittarius, which makes it a matter of belief. You don’t treat money as numbers. You treat it as a question of what you stand for, and a sensible rule that clashes with your principles doesn’t last a month.`,
      `There’s help in the chart for this. Jupiter works through your ordinary days and has an easy line to both of them, and that’s where your caution, your optimism and your taste for the new pull together. Saturn supplies the limit, Jupiter supplies the faith that it’s worth building, and Uranus supplies the unorthodox method. You do it your own way: a sideline, an odd arrangement, a skill nobody else in your family thought would pay. Jupiter is moving backwards, so the help tends to come on a second attempt.`,
      `Mars gives Saturn a hand from out of sight. You work quietly and keep going at something long after a louder person has given up, and that’s the steadiest outlet you have for the heat in the rest of the chart.`,
      `What doesn’t help is the missing Earth. The dull, repeated act of checking doesn’t happen by itself, because nothing in your chart pulls you towards it. You run on bursts of conviction, and when the conviction fades there’s no habit to catch you. It’s a savings jar kept on a moving train, and you keep looking to see whether it’s still on the shelf.`,
    ] },
  ],
}

export const SAMPLE_SIDEREAL: Account = {
  heading: `You’re known by what you keep.`,
  note: `The other of your two accounts, on its own terms, with the zodiac measured from the stars and read the Vedic way. Here the astrology is in the sentences, so you can see where each thing comes from.`,
  sections: [
    { bodies: [`venus`], heading: `The planet that carries you`, paragraphs: [
      `You know who you are by what you build and keep faith with, and much less by the first impression you make. Libra was rising by the stars, so Venus speaks for you, and Venus has gone to work in Scorpio, among the things you keep: your savings, your family, your word. That’s where your sense of self lives.`,
      `Scorpio belongs to Mars, so Venus is a guest there and has to earn its comfort. What people owe each other, what a family doesn’t say out loud, what happens to a thing when it ends: all of it lands in the place where you hold your own worth, and you take it personally.`,
      `Jupiter, strong in its own sign, looks straight at Venus, and that gaze is a protection. When a commitment goes wrong, something decent tends to turn up: a fair manager, an old friend with a lead, a second chance you didn’t ask for.`,
      `So the chart tilts one way. Your supports are real, and they reach you through discipline and repair. The good things arrive after something hard, and then they stay.`,
    ] },
    { bodies: [`saturn`], heading: `Building slowly, and loyally`, paragraphs: [
      `It’s the last working day of the month, and you move the same amount into the same account without a second thought. Nobody sees it and nobody thanks you for it. It’s one of the most personal things you do.`,
      `Saturn stands beside Venus in Scorpio, and for someone with Libra rising, Saturn is the great builder. The two of them together make what Jyotish calls a Raja Yoga: standing that comes through what you patiently put together. Home, family, the work you treat like family and your own intelligence all feed one store. A fund for someone’s schooling, a skill you’re paying for in evenings: these are how you know you’re real.`,
      `Saturn also makes your word slow and binding. You don’t promise easily. When you do, it holds, and the people around you know that “I’ll sort it” means it’s as good as done. Venus stands in Anuradha, the star of devotion, so none of this is for you alone. You keep turning up for the same family, the same team, the same cause.`,
      `It doesn’t sit easily, though. Scorpio is Mars’s ground, and Mars is no friend to Saturn. Saving feels like a tax. Keeping your word can feel like paying off a debt you don’t remember taking on. You can stand in a shop holding something you’d love, put it back, and walk out feeling both right and robbed.`,
      `So your worth builds up slowly. You don’t get the quick win, or the easy confidence some people walk around with. You get coin after coin in a jar you never raid, and every gain feels paid for.`,
    ] },
    { bodies: [`sun`], heading: `Leading by weighing things up`, paragraphs: [
      `You don’t lead by telling people what to do. You weigh a thing up in front of them until the answer is plain, and then you let them reach it alongside you.`,
      `Your Sun is in Libra, the sign where it has the least force of its own. The Sun wants to command and Libra wants to balance, so the urge to assert yourself bends to the room. You walk in and read the scale before you speak: who’s tense, who’s been overruled, where the fair answer is.`,
      `That weakness carries its own repair, because Mars is placed to lend the Sun its strength back. Your confidence wobbles and then it returns, usually through somebody else. A colleague repeats your point and it suddenly carries. An old contact recommends you for the role you didn’t apply for. You don’t seize standing. Your allies hand it back to you.`,
      `Mercury sits beside the Sun, among friends and moving backwards, so your mind is fair, articulate and never quite finished. You draft an important message three times. A friend asks what you’d do in their place, and you give an answer, take half of it back, then give a better one. They leave with a question properly turned over, which is more use to them than certainty.`,
      `What it costs is time and nerve. Now and then you let the balance of the room choose what you should have chosen yourself. The scales keep settling. When they stop, the reading is accurate, and everyone in the room knows it.`,
    ] },
    { bodies: [`moon`], heading: `Making a life’s work out of problems`, paragraphs: [
      `Your Moon is in Pisces among the things that need fixing, so you feel most like yourself with trouble in front of you. On a Monday morning somebody else’s crisis lands on your desk, and your mood steadies.`,
      `Difficulty turns, in this chart. Jupiter is at home in the same place, and Jyotish has a name for that, a Harsha Yoga: the hard ground has a good landlord, and the obstacle tends to become the ladder. An argument you’d written off comes round. A task nobody wanted turns into the thing you’re known for. Jupiter is moving backwards, so it often happens on a second pass.`,
      `Rahu is there too, and Rahu doesn’t settle. It wants the next problem, the next role, the next proof that you’re needed. Fix one thing and you’re looking for another, and a quiet week can feel strangely empty. Mars looks across at the Moon as well, like a voice that says the list isn’t done.`,
      `The Moon itself sits in Uttara Bhadrapada, the star of the serpent in deep water: something old and patient, coiled where nobody looks. You don’t get over things quickly. You carry them a long way, and they turn, slowly, into something you can hand to another person. It’s the exact advice a friend needs, and you have it because you’ve been thinking about it for years.`,
      `You’re at your best when something has gone wrong and someone looks at you, and you’re already rolling up your sleeves.`,
    ] },
    { bodies: [`mars`], heading: `Doing the work out of sight`, paragraphs: [
      `Someone asks what you did today and you say “not much”. You’ve rebuilt the household budget, corrected three mistakes in somebody else’s report and fixed the hinge on the back door. You don’t announce effort, because Mars, your drive, is in Virgo and out of view.`,
      `Mars looks after partnership in this chart, and it looks after what you keep, so that’s where the quiet effort goes. You fight for people by noticing what’s wrong and mending it before anyone else sees.`,
      `Mars stands in Hasta, the star of the hand, and your effort is exact. You see that the numbers are off by a small amount, that the seam is crooked, that the instructions skip a step. You’re a tailor working late in a back room, making stitches too fine for anyone at the counter to notice, and the coat hangs right because of them.`,
      `Virgo isn’t easy ground for Mars, though. Mars wants to charge and Virgo wants to check, so some of the force goes into second-guessing and drains away. Ketu is there too, and Ketu loosens whatever it touches. The skill can feel oddly detached, as if your competence belongs to you without being who you are.`,
      `Half of what keeps your household standing is work you’ve never mentioned to anyone.`,
    ] },
  ],
}

export interface PairChapter {
  /** Their readout ids in each chart, and the two the line joins. */
  yours: string[]; theirs: string[]; tie: [string, string]
  heading: string; you: string; them: string; paragraphs: string[]; keep: string
  label: string; tropical: { facts: string[]; says: string }; sidereal: { facts: string[]; says: string }
}

export const SAMPLE_PAIR_OPENING = `You both walk into a room the same way, watching first. Neither of you is fooled by the other’s small talk, and you both know it, and it’s a relief. The differences begin a few minutes later.`

export const SAMPLE_PAIR: PairChapter[] = [
  {
    yours: [`sun`, `mercury`], theirs: [`mars`], tie: [`sun`, `mars`],
    heading: `You go quiet and Sam gets louder`,
    you: `When something matters, your face stops moving.`,
    them: `When something matters, Sam says so, twice.`,
    paragraphs: [
      `When something matters to Sam, the room knows. Sam stands up, uses their hands, says it again. When something matters to you, you go still. So you each have a way of showing that a thing is important, and each of you reads the other’s as the opposite. Sam hears your silence as not caring. You hear the volume as a performance. You’re both saying the same thing, which is that this one counts.`,
      `Then it feeds itself. Sam gets louder to get an answer. The louder it gets, the stiller you go, because now there’s pressure on it and you’ve got weighing to do. The stiller you go, the more alone Sam feels with it, and up it goes again. Between friends it shows most when plans change.`,
      `There are two accounts of Sam as well. In the Tropical one Sam wants to be seen doing it well, and is stung when nobody claps. In the Sidereal one Sam is loud because they’re worried, the way you’d shout if a child ran towards a road. From across the table you can’t hear which it is. And you have two kinds of silence yourself, a hot one and a cool one, and Sam can’t hear those either. That’s how a small disagreement about parking comes to have so much going on in it.`,
    ],
    keep: `There are two of you in the room and four of you in the argument.`,
    label: `Your Sun, Sam’s Mars`, tropical: { facts: [`Your Sun 9° Scorpio`, `Sam’s Mars 10° Leo`], says: `Mars squares your Sun.` }, sidereal: { facts: [`Your Sun 15° Libra`, `Sam’s Mars 16° Cancer`], says: `Mars looks at your Sun, your Mercury and your rising sign.` },
  },
  {
    yours: [`venus`, `saturn`], theirs: [`moon`], tie: [`venus`, `moon`],
    heading: `You’ve shown it, and Sam is waiting to hear it`,
    you: `You show it by doing, and then you watch to see if it’s noticed.`,
    them: `Sam rests on things that stay put and get said out loud.`,
    paragraphs: [
      `What Sam needs is easy to describe. The same walk. Dinner on a Thursday. To be told that the plan hasn’t changed. Sam settles on things that stay where they are, and you do stay where you are; you’re the most loyal person at the table. So on paper this is the easy part.`,
      `What trips it is the testing. You go a little cool to see whether Sam comes to find you. Sam takes the temperature of a room through their skin, and doesn’t think “I’m being asked something”. Sam thinks the floor moved. They hold on tighter and ask, in plain words, several times, whether everything’s all right. You hear the asking as pressure. You’ve already mended the strap on their bag. What more could they want?`,
      `They’d like you to say it. In both charts this is where you two look straight at each other, and it’s the warmest thing between you when it goes well. Sam’s steadiness gives your feelings somewhere to land, and you give Sam a loyalty with some heat in it. You can sit in a room together not talking, and for once the silence isn’t one of yours.`,
    ],
    keep: `You think the strap said it.`,
    label: `Your Venus, Sam’s Moon`, tropical: { facts: [`Your Venus 28° Scorpio`, `Sam’s Moon 27° Taurus`], says: `They stand opposite each other.` }, sidereal: { facts: [`Your Venus, with Saturn 4° Scorpio`, `Sam’s Moon, exalted 3° Taurus`], says: `Each looks straight at the other.` },
  },
  {
    yours: [`saturn`, `jupiter`], theirs: [`mercury`, `sun`], tie: [`saturn`, `mercury`],
    heading: `Sam has the idea, and you make it stand up`,
    you: `You find the crack in the plan, and how to mend it.`,
    them: `Sam has a plan, and has already told people.`,
    paragraphs: [
      `Sam thinks out loud and in headlines. By the time you hear about an idea, four other people have. You go quiet (the cool one, this time) and you come back the next day with the two things that won’t work and how to get round them. Sam’s ideas are better for passing through you, and more of them get finished.`,
      `How it lands depends on where you say it. In front of people, it takes the shine off something Sam was proud of, and Sam feels marked by someone who should have clapped. In private, the same two sentences feel like being taken seriously. You forget the clapping. As far as you’re concerned, the work you did on it was the applause.`,
      `It goes the other way as well. You’ve been sitting on something for months, telling nobody, and Sam mentions it at dinner as if it’s settled. You’re appalled. Then you notice that people are nodding, and that you’ve been wanting somebody to say it for you since the spring.`,
    ],
    keep: `You thought the two corrections were the applause.`,
    label: `Your Saturn and Jupiter, Sam’s Mercury`, tropical: { facts: [`Your Saturn 18° Sagittarius`, `Sam’s Mercury 19° Leo`], says: `An easy trine between them.` }, sidereal: { facts: [`Your Jupiter, own sign 29° Pisces`, `Sam’s Mercury, Sun and Mars Cancer`], says: `Jupiter looks at all three.` },
  },
  {
    yours: [`venus`, `sun`, `mercury`], theirs: [`saturn`], tie: [`venus`, `saturn`],
    heading: `Sam is over it by supper, and you’re on the third draft`,
    you: `You end an argument by understanding it.`,
    them: `Sam ends an argument by dropping it.`,
    paragraphs: [
      `Sam’s temper is quick and then it’s done. They’ve said it, they feel better, they’d like to get on with the evening. You’re only getting started. You’re putting together a fair, careful, complete account of what went wrong, and it’s ready at about ten the next morning. Sam opens the door to it in a good mood.`,
      `So Sam is wary of the day after, and you find that the apology you were working on has been overtaken by a suggestion of lunch. You each think the other one ends things badly. Sam thinks you keep it alive. You think Sam left it lying on the floor and walked round it.`,
      `What holds is that neither of you goes. Sam is stubborn about the people they love, and you don’t know how to do a thing at half strength. You can be in the same disagreement for a week, on and off, between other things, and it doesn’t occur to either of you to wonder whether you’re both coming on Sunday.`,
    ],
    keep: `You’re both coming on Sunday.`,
    label: `Your Venus, Sun and Mercury, Sam’s Saturn`, tropical: { facts: [`Your Venus 28° Scorpio`, `Sam’s Saturn 21° Scorpio`], says: `They stand together.` }, sidereal: { facts: [`Your Sun and Mercury Libra`, `Sam’s Saturn, exalted 28° Libra`], says: `All three share a sign.` },
  },
]

export const SAMPLE_PAIR_QUESTION = `When Sam gets loud, which Sam is it? And when you go quiet, which you?`
