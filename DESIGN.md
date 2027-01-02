---
version: alpha
name: AXIS Dual-System Astrology
description: A copper instrument in a night sky, for a dual-system astrology product that keeps Tropical and Sidereal distinct and makes their divergence visible.
colors:                      # values: DOCTRINE.md, COLOR SYSTEM (29 December 2026)
  void: "#02030A"
  panel: "#131114"           # fields and panels; neutral, never a lighter navy
  line: "#EAE8F814"          # neutral hairline; the opacity is carried over, not ruled
  lineStrong: "#EAE8F838"    # control outline; carried over, not ruled
  heading: "#F1EFF6"
  body: "#CFCBD8"
  reading: "#D3CFDA"
  hint: "#A6A2B2"
  copper: "#CB6A43"          # things you press or follow
  ring: "#CB6A43"            # the metal of the wheel; same value, separate token
  live: "#2CC8C0"            # on now
  changed: "#B79CFF"         # a sign that differs between the two charts
  otherPerson: "#C8B3FF"     # the second person when two people are read together
  dangerText: "#E07070"      # carried over, not ruled
typography:
  reading:                   # ruled: DOCTRINE.md, READING SURFACE
    fontFamily: Newsreader
    fontSize: 23px
    lineHeight: 1.5
  heading:                   # face ruled; sizes are not
    fontFamily: Newsreader
  body:
    fontFamily: Newsreader
  label:
    fontFamily: Newsreader
  button:
    fontFamily: Newsreader
  position:                  # degrees, signs, houses; nothing else
    fontFamily: Courier Prime
  wordmark:                  # AXIS, TROPICAL, SIDEREAL; nothing else
    fontFamily: Cinzel
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  xxl: 48px
  section: 80px
  major: 120px
rounded:
  none: 0px
components:
  primaryButton:
    background: "{colors.copper}"
    text: "{colors.void}"
    typography: "{typography.button}"
  secondaryButton:
    background: "{colors.void}"
    text: "{colors.heading}"
    border: "{colors.lineStrong}"
    typography: "{typography.button}"
  activeControl:
    text: "{colors.live}"
    border: "{colors.live}"
  field:
    background: "{colors.panel}"
    text: "{colors.heading}"
    border: "{colors.lineStrong}"
  readingColumn:
    background: "{colors.void}"
    text: "{colors.reading}"
    typography: "{typography.reading}"
---

# AXIS Design System

> **Canonical for:** design direction, meaning how to apply the look `DOCTRINE.md` ratified on 29 December 2026 (READING SURFACE, COLOR SYSTEM, MOOD, FRAME-SHIFT WHEEL). Doctrine wins wherever the two differ. **Built:** `src/app/globals.css` holds the tokens and type classes, `src/lib/sky/` draws the wheel.

## Overview

AXIS is not a conventional horoscope app. It is for people who take astrology seriously enough to care about method, where the numbers come from, and careful interpretation.

The central idea must be visible in the interface: **Tropical and Sidereal come together in one reading about one person, and that reading is the product** (Kay, 2 January 2027). Lead with the two together. Both signs stay visible at the same size, and neither is shown as the answer.

The feeling is **a copper instrument in a night sky**. One thing on every page is made of metal: the zodiac wheel. Everything else is dark ground, one serif and thin lines, so the wheel stays the only object. When a page needs more interest, move the camera on the wheel before adding anything new.

### Brand personality

- Precise, serious, literate, restrained.
- Technical where it shows positions, plain everywhere else.
- Mysterious without fantasy kitsch, and never vague.
- Dense where the information is technical; spacious where the reader is meant to think.

### Target experience

**orientation → birth details → both charts → the turn of the ring → the reading**

### Product doctrine that design must preserve

- Tropical and Sidereal merge in the reading. Neither cancels the other: where they disagree, both stay true.
- **The Divergence** names how the two charts differ in one life. It is what the main reading is about. It is not a part, a panel, a tab or a toggle state of its own.
- "Offset" is geometric only: the live Lahiri angular quantity.
- One frame-shift wheel, never two functional wheels side by side.
- The main reading is one reading about one person, one entry per planet. Every heading names both placements, Tropical and Sidereal, at the same size.
- The Tropical account and the Sidereal account are separate readings, unlocked together.
- Positions in both zodiacs stay visible in every state, through the readout and the offset.
- Turning the wheel never changes or hides the main reading.
- Sign-boundary cusp mysticism is not part of AXIS and never appears as a visual feature.

### Open for Kay

Doctrine is unsettled or silent on these. Do not settle them in a build.

1. **The two violets.** `changed` and `otherPerson` are the same hue at slightly different lightness, and a two-person reading shows both.
2. **Where the two accounts live.** READING AND CHART gives the results page its tabs, and each account "its own place" without naming it.
3. **How much of the main reading is free, and how long it is** (THE READING AS ONE DOCUMENT 9).

## Colors

Most of a screen is void, light text and thin neutral lines. Each accent has one meaning and is never decoration.

### Ground

- **Void `{colors.void}`** is the floor of every page, the reading included. It reads as black, not blue.
- **Panel `{colors.panel}`** is for form fields and panels. Never make a raised surface by lightening the void: it turns navy.
- **Lines** are neutral, never copper.

### Copper

- **`{colors.copper}`** marks what you press or follow: the button fill, links, small copper labels, degrees, and the X of AXIS, flat.
- **`{colors.ring}`** is the metal of the wheel. The two share a value and stay two tokens, so the metal can be tuned without moving the buttons.
- Copper must look like copper, never brass or pale yellow.
- The ring is a machined object: separate turned faces, each with its own reflection, and signs cut into it. No bubbles, outlines or stickers.
- Each screen has one filled copper button.
- There is no brighter or lighter copper for fine lines. Fine lines are neutral.

### Live

`{colors.live}` means **on now**: the chosen zodiac, the open tab, the selected placement, keyboard focus. Nothing else, and never decoration.

### Changed, and the other person

- **`{colors.changed}`** marks a sign that differs between the two charts.
- **`{colors.otherPerson}`** marks the second person when two people are read together.

### Text

- Headings `{colors.heading}`, body `{colors.body}`, long reading `{colors.reading}`, hints `{colors.hint}`.
- All four clear 7:1 on both void and panel. Copper is 5.6:1 on void, which passes AA for text of any size.
- Text on a copper fill is void (5.6:1). Light text on copper is 3.2:1 and fails.

### Background atmosphere

- The sky is real: catalogue stars in their true places, the real Milky Way, and NASA photographs of the planets (`public/sky/`, built by `scripts/build-sky-assets.py`, credited on /method). Nothing in it is invented to fill space.
- Stars are sparse and low in contrast behind text. Grain disappears at a glance.
- No copper arcs, orbits or other metal in the background: the wheel is the only object. The one exception is three thin rings close around the home page's wheel (`PLATE_REACH`, `--plate-strength`). None runs behind the words.
- No readable constellation names or strong silhouettes behind text.

## Typography

Three faces, each with one job.

1. **Newsreader** sets everything you read, press or fill in: headings, prose, navigation, buttons, labels, fields, table headers, captions, status text.
2. **Courier Prime** sets positions only: degrees, signs, houses.
3. **Cinzel** appears in AXIS, TROPICAL and SIDEREAL, nowhere else.

**Capitals** appear only in AXIS, TROPICAL, SIDEREAL and the descriptor beside the wordmark. Everything else is sentence case. No small capital label sits above a heading.

Sizes other than the reading's are not ruled. The live sizes were set for Cormorant Garamond, which runs smaller at the same number, so refit them in Newsreader instead of copying them over.

### Reading typography

- 23px at a line height of about 1.5, about 65 characters to the line.
- Set straight on the void, with no raised panel behind it.
- Continuous prose: no bullets, no card for each paragraph.

Anything the reader needs to understand or act on is at least 12px with adequate contrast.

## Layout

### Global grid

- Max content width: about 1280–1360px.
- Horizontal padding: 48–72px desktop, 24–32px tablet, 18–20px mobile.
- Prefer asymmetric splits such as 5/7 or 7/5 over a centred card.
- Major sections use large vertical intervals, typically 80–120px.
- Hairline rules may run wider than the text.

### Home page

- AXIS is set in heavy Cinzel. On a phone it stands large above the headline; on a wide screen it signs the page at a smaller size.
- The wheel is far larger than the screen and runs off it, close on today's Sun: from the right beside the words, or arching up beneath them on a phone or any screen taller than it is wide. Tapping another planet brings that one round. It is never shown whole here. It stands on the sky as it is right now, computed for the Royal Observatory, Greenwich and labelled as such, with the Tropical/Sidereal toggle.
- The birth form is on the page, clear of the wheel, and follows it with no empty stretch between.
- No label above the headline, and one filled copper button.
- Where the page presents the two zodiacs, they are parallel. The layout never implies good and bad, or inner and outer.

### Results page

Four tabs: Chart, Reading, Timeline and Compatibility. It opens on Chart, where the wheel turns once, with a link to the Reading.

**Chart**

1. **Header:** name or neutral identifier, birth data and place, and the ephemeris source, kept quiet.
2. **The wheel,** with the Tropical/Sidereal toggle close to it and the offset always visible. Switching turns the ring by the live Lahiri ayanamsa; it never swaps the page.
3. **The readout:** every body with its Tropical position, its Sidereal position and whether the sign changes, in every toggle state.
4. **Body entries:** selecting a body opens its Tropical and Sidereal entries side by side, under one strip of sky with the body between its two rulers. This is where technique may be shown in full.

**Timeline**

- The dasha periods on their copper rulers, then in tables, labelled as a Sidereal technique. The wheel stands aside here and in Compatibility.

**Reading**

- One column of entries, one per planet, in a fixed order from the rising sign to the North node.
- Each heading gives the planet and both placements: "Moon: Cancer (Tropical), Gemini (Sidereal)". Headings come from the chart and are on the page before the prose.
- The prose under a heading is about the reader, with no list of evidence beside it.
- The toggle never changes it.

**The Tropical account and the Sidereal account** are two separate readings, open after payment and unlocked together. Neither is styled as the main one or as the other's template.

**After the reading,** "Cast another chart" is secondary and quiet, beside the control that saves the PDF.

### Method page

- A strong thesis opening, then Tropical, Sidereal and the divergence kept clearly apart.
- Measurement diagrams and source notes are welcome. Tables are precise, flat and legible.
- It explains a method. It is not a marketing benefits page.

### Compatibility

It is called Compatibility, never "Two people". It is a tab of the reader's own chart, with their details already in. `/synastry` takes two people and is not linked from the home page.

- No hearts, no romance-app motifs, no compatibility score.
- Both frames' links between the charts are shown, never one frame's alone.
- `{colors.otherPerson}` marks the second person throughout.
- Compatibility keeps its own order (the Tropical part, the Sidereal part, then The Divergence) until Kay rules on it.

### Responsive behaviour

- Keep the wheel large enough to read; it may approach viewport width.
- The readout may scroll sideways if it must. It never drops a system's column.
- An entry's heading keeps both placements in view at the same size, wrapping if it must.
- Prose stays in a single column with comfortable side padding.
- Remove decoration before removing functional labels.

## Motion

Movement answers the reader.

- The ring turns when they switch zodiac. This is the signature movement, long enough for the divergence to be legible.
- The camera moves on the wheel to what they are reading about.
- Nothing fades or slides in on scroll.
- Under `prefers-reduced-motion` the wheel goes straight to its place, with the offset still shown by its static arc.

## Depth and shape

- Radius 0, hairline rules, void background, no cards, no shadows. This holds everywhere.
- The wheel is the only thing drawn as an object, and its crop is always a hard edge, never a fade.
- No glassmorphism, frosted blur, glow or bloom.
- Circles belong to the wheel. They are not a general motif.

## Components

### Site header

- Sparse and thin, on opaque void: a translucent header lets scrolled content show through the wordmark and the links.
- AXIS at left with its descriptor, Log in at right as the outlined button. Nothing else: Method and Privacy are in the footer.
- One neutral hairline below it. No filled bar.

### Buttons and links

- **Primary:** copper fill, void text, square corners. One per screen.
- **Secondary:** no fill, neutral outline, heading-coloured text.
- **Link:** copper. `{colors.live}` only when the link is the open tab.
- Focus is `{colors.live}` and clearly visible.
- Hover is not ruled. Do not bring back a brighter copper for it.
- Tap targets stay comfortable however thin the line work.

### Birth form

- Labels in Newsreader, sentence case, above fields on `{colors.panel}`.
- Errors are written out in accessible danger text, not shown by a red border alone.
- The unknown-birth-time control says what is left out without a time.
- Place suggestions are a plain list.
- Clear helper text on why the time and place matter.

### Loading

- Say in plain words what is being computed.
- If anything moves, it is the wheel. No spinner and no skeleton cards.

### Frame toggle

- Two states, TROPICAL and SIDEREAL, in Cinzel. The chosen one is `{colors.live}`; the other stays visible.
- The offset sits beside it and is not a third state.

### The wheel

- One copper zodiac wheel, the same on the home page and the results page.
- The ring turns between the two zodiacs. The planets do not move with it.
- Planets, houses, axis labels, the Midheaven and the offset arc stay legible without a colour each.
- The selected placement is `{colors.live}`.
- Degrees, signs and houses on the wheel are in Courier Prime.
- No curved decorative text, no inscriptions.
- With no birth time there is no Ascendant, Midheaven or house on it.
- The Stellar, graticule and plate treatments are deleted when the copper wheel ships.

### Readout and tables

- Columns for body, Tropical, Sidereal and the change of sign, aligned on their figures.
- Positions in Courier Prime; names and headers in Newsreader.
- Thin neutral rules, no boxed cells, no rounded container.
- A changed sign is `{colors.changed}`. The selected row is `{colors.live}`, as a thin line or a point, never a full fill.

### Entry headings

- The planet, then its Tropical and its Sidereal sign, at the same size and weight.
- A heading still waiting for its prose is quieter, so the list reads as contents.
- A sign the two charts share is given twice, like any other, and is never marked as proof.

### Failure and streaming

- A failed part is visible, offers a retry, and leaves everything already read in place.

### Resume prompt

- Shown above the home page when this browser cast a chart in the last 30 days (`lib/saved-chart`).
- A thin row, not a card: a plain line naming the last chart, a secondary "Open it again" and a quiet "Forget it".

### The wall (end of the free reading)

- Appears where the free part ends, when the paywall is enabled.
- A plain explanation and one primary action at most.
- It is an ending, not an error: no danger colour, and what was already read stays in place.

### Saved PDF

- It keeps the screen theme (Doctrine: PRINT SURFACE). `@media print` forces backgrounds (`print-color-adjust: exact`) and paints `@page` with the void, so the margins stay dark. No token is remapped.
- Controls, the starfield and the grain do not print. The whole reading prints in reading order, whatever was open on screen, so anything missing from the DOM is missing from the PDF.
- The wheel is a canvas (`src/lib/sky/`) and prints as a bitmap of the whole wheel. Check any change by rendering a PDF.

### Footer

- Sparse and aligned: the offset, the ephemeris methods, the page links.
- Sentence case, like everything else.

## Do and don't

### Do

- Make the Tropical/Sidereal distinction obvious at all times.
- Keep the offset visible whenever the wheel is on screen.
- Use type, alignment, thin rules and empty space before reaching for a container.
- Make long reading more comfortable than anything around it.
- Keep contrast and tap targets accessible even when the design is minimal.

### Don't

- Don't use gold, brass or pale yellow. Copper is the accent.
- Don't blend two accent colours in a gradient.
- Don't use purple and blue "astrology app" gradients.
- Don't use parchment, zodiac wallpaper, tarot styling, candles, crystals or velvet.
- Don't put a second metal object on a page.
- Don't set reading prose in Tropical and Sidereal columns. Only the evidence and the Chart tab's entries sit side by side.
- Don't label the main reading Synthesis, Integration, The Gap, Combined Reading, Unified Reading, Complete Picture or Final Truth.
- Don't imply that one chart wins, or that the two average out to one answer.
- Don't invent testimonials, star ratings, user counts or reviews.
- Don't show a compatibility score or an "X% match".
- Don't reintroduce named sign-boundary cusps.

The final test for any screen: **is the wheel the only object on it, and are both charts still there?**
