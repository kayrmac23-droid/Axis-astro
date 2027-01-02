// Placeholder text for LetterPanel layout work (NEXT_PUBLIC_AXIS_LETTER_FIXTURE).
// Not a reading: nothing here describes a real chart. Some paragraphs name a
// body, so the wheel can be seen following them. Three short parts in the
// shape /api/letter streams (a "## " heading per theme, paragraphs between).

export const LETTER_FIXTURE: Record<'tropical' | 'sidereal' | 'divergence', string> = {
  tropical: [
    '## The first placeholder theme',
    'This paragraph is layout text. It stands where the opening of the Tropical part will sit, and it is long enough to wrap across a few lines at the reading measure so line length and leading can be judged by eye.',
    'A second paragraph follows, so the gap between paragraphs shows. It says nothing about any chart.',
    'This one names the Sun, so the wheel goes to the Sun and stays there while the paragraph is at the reading line. It is padded with a further sentence or two, because a paragraph in a real letter runs to five or six lines and the wheel needs that long to arrive.',
    'This one names the Sun and Neptune together, so the wheel shows the two of them and the sky between them. Where the chart has an aspect between the two, the line is drawn; where it has none, no line appears.',
    '## The second placeholder theme',
    'Another paragraph under a second heading, to show how a theme break sits on the reading surface. It names Venus.',
    'This paragraph names nothing, so the wheel holds still where the last one left it.',
    'This one names the Moon and Jupiter, a long way from where the wheel was, to show the longer turn.',
  ].join('\n\n'),
  sidereal: [
    '## The first placeholder chapter',
    'This paragraph is layout text for the Sidereal part. It repeats the shape of the Tropical fixture so the two parts can be compared for rhythm and spacing.',
    'It names the Lagna, which the wheel knows as the Ascendant, and the ring has turned to Sidereal on the way in.',
    'A second paragraph, about Mercury and nothing in particular.',
    '## The second placeholder chapter',
    'The closing paragraph of the Sidereal fixture names Rahu and ends here.',
  ].join('\n\n'),
  divergence: [
    '## The placeholder divergence',
    'This paragraph is layout text for The Divergence, the part that ends the document. Below it the page links back to the chart.',
    'It names Saturn and the Moon, and the ring stays as it was, because this part belongs to neither zodiac.',
    'A final paragraph, so the end of the document can be checked against the link.',
  ].join('\n\n'),
}
