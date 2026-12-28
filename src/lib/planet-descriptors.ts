export interface PlanetDescriptor {
  name: string
  keywords: string
  description: string
}

export const TROPICAL_DESCRIPTORS: Record<string, PlanetDescriptor> = {
  Sun: {
    name: 'The Sun',
    keywords: 'organizing principle · conscious identity · vitality · the self in formation',
    description: `The Sun is the organizing principle of conscious identity — the coherent self that everything else in the psyche orbits. Sign describes the mode of that self-organization; house shows the primary arena of expression. A person moves toward their Sun over a lifetime rather than simply being it from birth.`
  },
  Moon: {
    name: 'The Moon',
    keywords: 'instinctive response · emotional need · early patterning · pre-reflective self',
    description: `The Moon maps the emotional body below the threshold of deliberate choice — the instinctive responses, the needs that precede reflection, and the patterns formed in early life that continue operating beneath conscious awareness. Sign characterizes the emotional register; house shows which domain of life carries the most instinctive charge. What the Moon requires to feel intact is not negotiable in the way that other psychological needs are.`
  },
  Mercury: {
    name: 'Mercury',
    keywords: 'cognitive style · communication · perception and expression · how the mind moves',
    description: `Mercury describes cognitive style rather than intelligence in the abstract — the characteristic speed, direction, and texture of a particular mind, and how perception becomes language. Sign determines the mode of thought and communication; house concentrates both into a specific domain. The gap between what Mercury perceives and what it can clearly articulate is often where the most revealing interpretation lives.`
  },
  Venus: {
    name: 'Venus',
    keywords: 'value structure · relational mode · aesthetic sensibility · what you reach for',
    description: `Venus governs the value structure — what a person finds worth having, worth pursuing, and worth giving — and how that structure expresses itself in relationship and aesthetic life. Sign characterizes how affection and attraction move; house shows the domain where that value-orientation is most visible. Venus describes the specific form intimacy must take to register as real rather than approximate.`
  },
  Mars: {
    name: 'Mars',
    keywords: 'drive · assertion · will in motion · anger as information',
    description: `Mars describes the will in action — the quality of drive, the form assertion takes, and the physiological and behavioural response when something is at stake. Sign characterizes the quality of that impulse; house reveals the primary arena. Anger, in Mars's framework, is not a problem to be managed but information about where the will has been blocked or violated.`
  },
  Jupiter: {
    name: 'Jupiter',
    keywords: 'expansion · belief · overreach · the framework that makes life legible',
    description: `Jupiter marks the domain of expansion — where a person reaches beyond the immediately demonstrable toward belief, risk, and the larger framework that makes a life feel coherent. Sign colours the quality of that reach; house shows the arena. The tension between genuine faith and inflation is structurally built into every Jupiter placement, and the reading must hold both possibilities.`
  },
  Saturn: {
    name: 'Saturn',
    keywords: 'earned authority · limitation · where shortcuts fail · fear and mastery',
    description: `Saturn identifies the domain where shortcuts reliably fail and competence requires sustained effort. Its placement shows where authority must be earned through direct contact with limitation — not imposed, not inherited, but built. Fear and mastery tend to concentrate in the same placement, and a complete reading holds both as part of the same developmental process rather than treating one as the destination.`
  },
  Ascendant: {
    name: 'The Ascendant',
    keywords: 'instinctive presentation · outward register · the first exterior of the self',
    description: `The Ascendant describes the first exterior of the self — the sign on the eastern horizon at birth, governing instinctive approach, physical presence, and the register in which a person meets the world before relationship deepens. It is a real part of the person, and the lens through which the other planets express themselves outwardly.`
  },
  Uranus: {
    name: 'Uranus',
    keywords: 'autonomy · rupture · originality · where continuity creates friction',
    description: `Uranus marks where the need for autonomy overrides the pull toward consistency — where the drive to operate outside established patterns is not preference but structural necessity. Its house placement shows the life domain where disruption and originality concentrate, where the unexpected tends to arrive, and where attachment to continuity creates the most resistance.`
  },
  Neptune: {
    name: 'Neptune',
    keywords: 'permeability · dissolution · idealism · where the real and imagined merge',
    description: `Neptune describes where the ego's boundary becomes permeable — where the distinctions between self and world, real and imagined, present and longed-for, are structurally unstable. Its house placement shows the domain most susceptible to idealism, confusion, and the pull toward something beyond the ordinary. The reading must name both the creative and the delusional potential, which are not opposites but the same permeability pointed in different directions.`
  },
  Pluto: {
    name: 'Pluto',
    keywords: 'concentrated power · irreversible change · compulsion · what cannot stay surface-level',
    description: `Pluto governs the domain of concentrated power and irreversible change — where surface-level treatment fails and the underlying psychological structure must be directly encountered. Its house placement shows where compulsion, intensity, and transformation tend to concentrate over a lifetime. A Pluto placement is not inherently destructive; it is inherently unable to remain at surface level indefinitely.`
  },
  Nodes: {
    name: 'The Lunar Nodes',
    keywords: 'developmental axis · what the self reaches into · what it leans on by default',
    description: `The lunar nodes describe the psychological direction of growth in this lifetime — not a karmic verdict, but a structural pull along which the self stretches and matures. Rahu (North Node) names the unfamiliar territory the self is drawn toward, often awkwardly and with risk of overreach; Ketu (South Node) names the over-developed competence the self leans on by default. The nodal axis is the one psychological coordinate that names a direction inside the chart rather than a static placement.`
  }
}

export const SIDEREAL_DESCRIPTORS: Record<string, PlanetDescriptor> = {
  Lagna: {
    name: 'The Lagna',
    keywords: 'the rising sign · the Lagna lord · the house every house is counted from',
    description: `In Jyotish, the Lagna is the rising sign and the first house, and every other house is counted from it. The Lagna lord's placement and sign status set the overall quality and direction of vitality, and each planet is read partly through its relationship to the Lagna and its lord. The Tropical Ascendant and the Sidereal Lagna are two readings of the same horizon point, each in its own technique.`
  },
  Sun: {
    name: 'The Sun',
    keywords: 'atma · identity · the Sun read with Jyotish technique',
    description: `In Jyotish, the Sun represents the atma, the seat of consciousness. Read with Jyotish technique — its sign status, the houses it rules, the grahas that aspect it — the Sidereal Sun gives a second account of identity, held beside the Tropical one and ranked against neither. Its nakshatra, through its lord and deity, adds a quality the sign alone does not name.`
  },
  Moon: {
    name: 'The Moon',
    keywords: 'manas · instinctive mind · felt sense of existence · nakshatra',
    description: `In Jyotish, the Moon is the primary indicator of mind and inner life, read alongside the Lagna. It governs manas, the instinctive processing that precedes deliberate thought. Its nakshatra, through its lord and deity, describes the character of a person's emotional nature, and the Vimshottari dasha periods are counted from the natal Moon's nakshatra.`
  },
  Mercury: {
    name: 'Mercury',
    keywords: 'discriminating intellect · analysis · how perception becomes expression',
    description: `In Jyotish, Mercury governs the discriminating intellect — the capacity to analyse, distinguish, and articulate. It shows the essential mode of cognition and communication: how perception becomes language, how analysis becomes expression. Its sign status and nakshatra show whether this function works with ease, or where it characteristically comes under strain.`
  },
  Venus: {
    name: 'Venus',
    keywords: 'pleasure · beauty · what is sought in connection · relational nature',
    description: `In Jyotish, Venus governs pleasure, beauty, and what a person finds satisfying. It describes the relational nature: what is instinctively sought in connection, what registers as beautiful, and where longing concentrates. Its sign status and nakshatra show whether this works with ease or under strain.`
  },
  Mars: {
    name: 'Mars',
    keywords: 'courage · instinctive will · directed energy · action before reflection',
    description: `In Jyotish, Mars governs courage, vitality, and the instinctive will. A Mars in a strong sign status gives decisive, directed energy; a strained one gives impulsiveness, or drive that is blocked and seeks expression elsewhere. Its nakshatra names the quality of how this force moves.`
  },
  Jupiter: {
    name: 'Jupiter',
    keywords: 'wisdom · dharma · the teacher-principle · genuine expansion',
    description: `In Jyotish, Jupiter is the teacher-planet — governing wisdom, dharma, and the principle of genuine expansion. A strong Jupiter amplifies insight, generosity, and right orientation; a Jupiter in a weak sign status shows where understanding comes harder. Jupiter's relationship to the Lagna lord is among the most significant considerations in Jyotish.`
  },
  Saturn: {
    name: 'Saturn',
    keywords: 'karma · time · unavoidable effort · slow results',
    description: `In Jyotish, Saturn governs karma and time — the domain where effort is unavoidable and outcomes take longer than expected. Its placement shows where sustained difficulty concentrates. Its sign status shows how that difficulty sits: whether it builds competence, wears a person down, or both.`
  }
}

export const SYNTHESIS_DESCRIPTORS = {
  agree: {
    title: 'One Sign, Two Readings',
    keywords: 'a sign held in both frames · each read in its own terms',
    description: `Where one of your planets sits in the same sign in both zodiacs, you get two readings of that sign side by side, each in its own frame's technique. They may land close together or far apart. A shared sign is a shared starting point for you, and no extra certainty. Where none of your planets keeps its sign, this part says so and stops.`
  },
  diverge: {
    title: 'Where They Part',
    keywords: 'where the frames part · what each account says',
    description: `Where your Tropical account points one way and your Sidereal account points another, this part sets the two side by side and says what living with both is like for you. A divergence is no error waiting to be corrected. Neither framework ranks above the other; you are read by both at once.`
  },
  tension: {
    title: 'The Central Tension',
    keywords: 'each account\'s pull · where the two meet in one life',
    description: `The central tension names the pull each account exerts on you and the situations it runs in, and finds where those situations meet in your life. The two accounts stay separate: the tension stays open, and neither account explains the other.`
  },
  closing: {
    title: 'Living the Divergence',
    keywords: 'final precision · how the divergence is inhabited',
    description: `The closing describes how you live inside the divergence between your Tropical account and your Sidereal account, a divergence that does not close. It ends on one precise observation, said plainly and without softening.`
  }
}
