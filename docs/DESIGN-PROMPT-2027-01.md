# Design prompt: the AXIS home page and account (January 2027)

Paste everything below the line into a new Claude chat, with two or three phone screenshots of the current site. It needs no access to the code.

---

You are designing AXIS, an astrology site, on a phone first. I want to see real alternatives, so give me three directions that differ in structure, not in colour or decoration. I will pick one, or parts of each.

## What AXIS is

Astrology has two zodiacs. TROPICAL is measured from the seasons. SIDEREAL is measured from the fixed stars. They are about 24 degrees apart, so most people have a different sign for most planets in each. Other sites pick one. AXIS casts both for the same birth and brings them together in one long reading, planet by planet, about how the two live and interact in one person. That combined reading is the product.

The reader takes astrology seriously but may know neither system. They read on a phone, at night, for twenty minutes at a time. They should feel they have opened a precise instrument that is about them.

## What to design

Build one working HTML prototype for each direction. Everything must be clickable, using the content supplied below.

**1. Home page, signed out**
- Top bar: AXIS on the left, "Log in" on the right, and nothing else.
- "Method" is linked at the bottom of the page, never in the top bar. No Compatibility and no Sample anywhere on this page.
- Headline: "You have two birth charts. They're both you."
- Line under it: "One is measured by the seasons, the other by the stars. AXIS reads how they live together in you."
- One main action. The birth form (date, time, place, and "I don't know my time") has to be reachable in one tap, or already on the screen.
- The copper zodiac wheel.
- A short proof of the idea: one planet, its two signs, and what the two do together.

**2. Log in and create account**
- Email and a password, with a way to reset a forgotten one. No social buttons.
- Say plainly what is saved (birth details, readings, email) and that it can be exported or deleted.

**3. The account, signed in**

The whole site becomes theirs. The home page's sales copy is gone and their chart is the first thing they see. It has these places:
- **Chart**: their wheel, a switch that turns the zodiac ring between TROPICAL and SIDEREAL, and every placement in both.
- **Reading**: their saved combined reading, one entry per planet. Coming back, they land where they stopped. The full Tropical account and the full Sidereal account are also here, for anyone who wants each chart on its own. They come second.
- **Timeline**: their Sidereal planetary periods, past, current and future. Names and dates only. It never says what a period will bring.
- **Compatibility**: them and one other person, with people they have already saved.
- **Account**: email, birth details, plan, export, delete. Keep it out of the main navigation.

Decide how they move between the first four on a phone. Try at least two patterns across your three directions, for example a bottom bar, tabs under the header, or one continuous page with a way to jump.

**4. The states people forget**
- First sign-in, before any chart exists.
- A reading still being written. It takes a few minutes and arrives planet by planet.
- No birth time: no rising sign, no houses and no timeline. Say so in words and never leave a gap.
- The end of the free part, with one action. Write "Price to be set" where a price goes. Do not invent prices, plans, discounts or a trial.

## The size that matters

Design at 360 by 611 pixels. That is the space left on my phone between the status bar and the browser's own bars. In the first 611 pixels of the home page I must see what AXIS is, one thing to press, and enough of the wheel to want more. Then check 390, 820 and 1440 wide.

## What was wrong with the last version

- Dozens of thin orange rings filled the background behind the words. Three faint ones close to the wheel is the most I want. None is fine.
- The logo was huge and the headline had to compete with it.
- Everything was centred, so there was no clear place to start reading.
- Nothing on the first phone screen could be pressed.
- The page repeated itself lower down.

## Fixed

**The idea**
- Tropical and Sidereal come together in one reading about one person. Design for that, and not for two readings side by side.
- Neither chart cancels the other. Where they disagree, both stay true and the reading says what it is like to live with both. It never averages them or picks a winner.
- Never write "the complete picture", "your true self" or "the real you", or imply that one chart is deeper.
- Wherever a placement appears, both signs appear, at the same size. TROPICAL and SIDEREAL get equal weight in every layout.
- No invented reviews, ratings, user counts or press logos. No compatibility score.
- No predictions.

**The look**
- Near-black ground `#02030A`. Fields and panels `#131114`, never navy.
- Text: headings `#F1EFF6`, body `#CFCBD8`, long reading `#D3CFDA`, quiet `#A6A2B2`.
- Copper `#CB6A43` for the wheel and for things you press. Never gold or brass.
- Teal `#2CC8C0` only for what is on now: the open tab, the chosen zodiac, keyboard focus.
- Violet `#B79CFF` only for a sign that differs between the two charts.
- Newsreader for everything you read or press. Cinzel only for the words AXIS, TROPICAL and SIDEREAL. Courier Prime only for degrees, signs and houses.
- The wheel is the one metal object on the page. Square corners. No cards, shadows, glass, glow or purple gradients. No tarot, crystals, candles or zodiac wallpaper.
- The reading is set at 22px or more, one column, about 65 characters to a line on a wide screen.
- Sentence case, except AXIS, TROPICAL, SIDEREAL and the line beside the logo. No small capital label above a heading.

**Use**
- Every tap target is at least 44px. Text contrast is at least 4.5 to 1.
- Nothing fades in on scroll. With reduced motion on, the wheel goes straight to its place.

## Open, and yours to push on

- The layout of every screen, and what comes first.
- How close the wheel is, where it sits, how much of it shows, and whether it stays on screen while someone reads.
- Type sizes, spacing and rhythm.
- The navigation, and how the site changes when someone signs in.
- How two signs sit side by side on a narrow screen. This is the hardest problem here, so solve it properly.
- Dropping anything that does not earn its space.

## Real content

Use this chart and this text. Do not write filler.

Born 14 March 1992, 10:45 am, Perth, Australia. The two zodiacs are 23°44′ apart.

| | TROPICAL | SIDEREAL |
|---|---|---|
| Ascendant | 20°01′ Taurus | 26°16′ Aries |
| Sun | 23°47′ Pisces, house 11 | 0°02′ Pisces, house 12 |
| Moon | 20°01′ Cancer, house 3 | 26°16′ Gemini, house 3 |
| Mercury | 10°43′ Aries, house 12 | 16°59′ Pisces, house 12 |
| Venus | 0°09′ Pisces, house 11 | 6°25′ Aquarius, house 11 |
| Mars | 19°11′ Aquarius, house 10 | 25°27′ Capricorn, house 10 |
| Jupiter | 7°52′ Virgo, house 5 | 14°08′ Leo, house 5 |
| Saturn | 14°16′ Aquarius, house 10 | 20°31′ Capricorn, house 10 |
| North node | 6°44′ Capricorn, house 9 | 13°00′ Sagittarius, house 9 |

Every sign changes except the Sun's.

**Moon: Cancer (Tropical), Gemini (Sidereal)**

Your Moon is in Cancer in one chart and Gemini in the other, so you feel things deeply and start explaining them almost straight away. You can describe a hurt clearly while you're still in the middle of it. People hear how calm you sound and assume you're over it, so you often get less comfort than you need, and you're left wondering why nobody noticed.

The Moon is in your 3rd house, and you look after people by keeping in touch. You check in, you remember what someone told you last time, and you ask the next question. You're as loyal as Cancer and as restless as Gemini, so you keep a lot of people close and give each of them a little at a time. Most of them feel well looked after. The one or two who want you to themselves feel rationed, and they're right.

**Mars: Aquarius (Tropical), Capricorn (Sidereal)**

Your Mars is in Aquarius in one chart and Capricorn in the other, so you want to rise and you want to do it your own way. You end up climbing inside organisations you keep arguing with. You earn trust by being the most reliable person there, then use it to change how things are done.

**Timeline, long periods:** Jupiter to Sep 2000. Saturn to Sep 2019. Mercury to Sep 2036 (now). Ketu to Sep 2043. Venus to Sep 2063.
**Inside Mercury:** Sun to Oct 2026. Moon to Mar 2028 (now). Mars to Mar 2029. Rahu to Sep 2031.

## How to work

1. Before drawing, name each direction and say in two sentences what it bets on and what it gives up. If two would look alike with the colours removed, replace one.
2. Build all three at 360 wide: home, the signed-in Chart, and Reading. Draw the wheel properly, with twelve signs, degree marks and the planets at the positions above.
3. Look at each at 360 by 611 and fix what you see: crowding, clipped text, a weak first screen, anything that could belong to another astrology site.
4. Show me the three side by side. Say which you would choose and why, and what is weakest about it.
5. Stop there and wait for my pick. Then build every screen and state listed above, and the wider sizes, for that one.
