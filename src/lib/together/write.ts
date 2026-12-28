// lib/together/write.ts
//
// The combined reading's writer: three streamed calls, each knowing the ones
// before it. No plan call: the chapters are chosen in code (chapters.ts), and
// both charts' facts are the evidence. Shares the letter's streaming pipeline
// and claim gate (lib/letter/write.ts streamProse).
import Anthropic from '@anthropic-ai/sdk'
import type { DualChartData } from '@/lib/astro-calc'
import { getAnthropicKey } from '@/lib/env'
import { buildDivergencePlan } from '@/lib/interpretation-engine'
import { formatSectBlock } from '@/lib/letter/sect'
import { LETTER_THINKING_HEADROOM_TOKENS, LETTER_TOKENS_PER_WORD, readerBlock, streamProse, type LetterPartResult, type WriteLetterPartOptions } from '@/lib/letter/write'
import { stripOrbWorking, timeKnownFor, trimDivergenceSummary, writerFactsFor } from '@/lib/letter/writer-facts'
import { bodyName } from '@/lib/plain-place'
import { buildReadoutRows } from '@/lib/readout'
import { TOGETHER_BRIEF, TOGETHER_EXAMPLES } from './brief'
import { chaptersFor, chaptersOfPart, partWords, TOGETHER_PARTS, type ChapterSpec, type TogetherPart } from './chapters'
import { TOGETHER_PREFIX } from './format'

// Bump on any change to the brief, the examples, the facts, the chapters or the
// format: it binds the stored and cached parts.
export const TOGETHER_VERSION = 'together-v1'

export interface PriorTogetherPart { part: TogetherPart; text: string }

export const chapterPlan = (d: DualChartData): ChapterSpec[] => chaptersFor(buildReadoutRows(d))
export const togetherTargetWords = (part: TogetherPart, d: DualChartData): number => partWords(chapterPlan(d), part)

export function togetherSystemBlocks(): Anthropic.TextBlockParam[] {
  return [{ type: 'text', text: `${TOGETHER_BRIEF}\n\n${TOGETHER_EXAMPLES}`, cache_control: { type: 'ephemeral' } }]
}

/** Both charts, each in its own technique. The same block for every part. */
function factsBlock(d: DualChartData): string {
  const jyotish = buildDivergencePlan(d).evidence
    .filter(e => e.frame === 'sidereal' || e.kind === 'yoga')
    .map(e => `· ${trimDivergenceSummary(e.summary).replace(/^Sidereal (?:relationship|yoga):\s*/, '')}`)
  const sect = formatSectBlock(d)
  return [
    `<tropical_facts>\n${writerFactsFor(d, 'tropical')}${sect ? `\n\n${sect}` : ''}\n</tropical_facts>`,
    `<sidereal_facts>\n${writerFactsFor(d, 'sidereal')}${jyotish.length ? `\n\nDRISHTI, CONJUNCTION AND YOGA:\n${stripOrbWorking(jyotish.join('\n'))}` : ''}\n</sidereal_facts>`,
  ].join('\n\n')
}

const NAMES: Record<string, string> = { asc: 'the rising sign and its ruler', rahu: 'the nodes, Rahu and Ketu', sun: 'the Sun', moon: 'the Moon' }
const about = (c: ChapterSpec): string => {
  if (!c.bodies.length) return 'about the whole: the one thing the two accounts keep doing together in the chapters before it, named plainly'
  const names = c.bodies.map(b => NAMES[b] ?? bodyName(b))
  return names.length > 1 ? `about ${names.join(' and ')}, and what they do to each other` : `about ${names[0]}`
}

function taskText(part: TogetherPart, d: DualChartData): string {
  const all = chapterPlan(d), mine = chaptersOfPart(all, part), first = part === TOGETHER_PARTS[0], last = part === TOGETHER_PARTS[2]
  const words = partWords(all, part), n = (x: number) => (Math.round(x / 50) * 50).toLocaleString('en-GB')
  const lines = [
    first ? 'Write the opening of the reading and its first chapters.' : last ? 'Write the last chapters of the reading.' : 'Write the next chapters of the reading.',
    ...(first ? [] : ['Your reader has just read everything in <earlier_part>. Go on from there with new moments, new objects and new turns of phrase, and refer back in a few words where a chapter builds on one before it.']),
    ...(first && !timeKnownFor(d) ? ['Your reader’s birth time is unknown, so there is no rising sign and there are no houses. Say so in one plain sentence in the opening. Where a planet’s sign is uncertain, write what its two signs share.'] : []),
    '',
    'Use this layout exactly, with a blank line between paragraphs, and the labels and chapter keys as they are given:',
    '',
    ...(first ? ['LINE: one sentence that says who your reader is, with both accounts in it', '', 'two or three paragraphs: your reader walking into an ordinary moment, the two accounts introduced by what each does in it, and what runs through everything that follows', ''] : []),
    ...mine.flatMap(c => [
      `## ${c.key}: heading`,
      'TROPICAL: one sentence', 'SIDEREAL: one sentence', '',
      `the chapter, ${about(c)}`, '',
      c.bodies.length ? 'KEEP: the line to keep' : 'QUESTION: one short question for your reader to carry away', '',
    ]),
    `LENGTH, a hard requirement: ${words.toLocaleString('en-GB')} words for this part, between ${n(words * .9)} and ${n(words * 1.1)}. That is about ${mine.some(c => c.bodies.length) ? '400' : '330'} words a chapter. Give a chapter more where its evidence is richer.`,
  ]
  return `<task>\n${lines.join('\n')}\n</task>`
}

export interface TogetherRequestInput {
  part: TogetherPart
  chartData: DualChartData
  priorParts: PriorTogetherPart[]
  now?: number
}

/** The user content: facts and each earlier part cached, the task last. */
export function togetherUserBlocks({ part, chartData, priorParts, now }: TogetherRequestInput): Anthropic.TextBlockParam[] {
  const cached = (text: string): Anthropic.TextBlockParam => ({ type: 'text', text, cache_control: { type: 'ephemeral' } })
  return [
    cached([readerBlock(chartData, now), factsBlock(chartData)].filter(Boolean).join('\n\n')),
    ...priorParts.map(p => cached(`<earlier_part>\n${p.text.trim()}\n</earlier_part>`)),
    { type: 'text', text: taskText(part, chartData) },
  ]
}

let anthropicClient: Anthropic | null = null
const getAnthropic = () => (anthropicClient ??= new Anthropic({ apiKey: getAnthropicKey() ?? undefined }))

/** Write one part. Throws ModelRefusalError on a refusal, and on an empty reply. */
export async function writeTogetherPart(
  part: TogetherPart, chartData: DualChartData, priorParts: PriorTogetherPart[],
  options: Pick<WriteLetterPartOptions, 'client' | 'now' | 'onText' | 'onUsage' | 'requestOptions' | 'claims'> = {},
): Promise<LetterPartResult> {
  return streamProse({
    label: `letter/${part}`, kind: 'together-write', prior: priorParts.length,
    maxTokens: Math.ceil(togetherTargetWords(part, chartData) * LETTER_TOKENS_PER_WORD * 1.4) + LETTER_THINKING_HEADROOM_TOKENS,
    system: togetherSystemBlocks(),
    content: togetherUserBlocks({ part, chartData, priorParts, now: options.now }),
  }, { ...options, client: options.client ?? getAnthropic(), claims: options.claims && { ...options.claims, prefix: TOGETHER_PREFIX } })
}
