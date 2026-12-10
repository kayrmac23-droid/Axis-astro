// Placeholder text for LetterPanel layout work (NEXT_PUBLIC_AXIS_LETTER_FIXTURE).
// Not a reading: nothing here describes a real chart. Three short parts in the
// shape /api/letter streams (a "## " heading per theme, paragraphs between).

export const LETTER_FIXTURE: Record<'tropical' | 'sidereal' | 'divergence', string> = {
  tropical: [
    '## The first placeholder theme',
    'This paragraph is layout text. It stands where the opening of the Tropical part will sit, and it is long enough to wrap across a few lines at the reading measure so line length and leading can be judged by eye.',
    'A second paragraph follows, so the gap between paragraphs shows. It says nothing about any chart.',
    '## The second placeholder theme',
    'Another short paragraph under a second heading, to show how a theme break sits on the reading surface.',
  ].join('\n\n'),
  sidereal: [
    '## The first placeholder chapter',
    'This paragraph is layout text for the Sidereal part. It repeats the shape of the Tropical fixture so the two parts can be compared for rhythm and spacing.',
    'A second paragraph, again about nothing in particular.',
    '## The second placeholder chapter',
    'The closing paragraph of the Sidereal fixture ends here.',
  ].join('\n\n'),
  divergence: [
    '## The placeholder divergence',
    'This paragraph is layout text for The Divergence, the part that ends the document. Below it the page links back to the chart.',
    'A final paragraph, so the end of the document can be checked against the link.',
  ].join('\n\n'),
}
