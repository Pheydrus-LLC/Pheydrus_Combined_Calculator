/**
 * Relationships Cheat Code: romance advice for the birth-chart placements
 * that hurt love most. Each one is already an F finding in Force 1 (Sun or
 * Venus in the 12th; Pluto, Neptune or Uranus in the 1st, 5th or 7th), and
 * this copy is shown with that finding, highlighted when the client's goal
 * mentions love or relationships.
 *
 * Source: "RELATIONSHIPS CHEAT CODE" (Pheydrus internal). Uranus in House 7
 * is reworded to stand on its own, without pointing at Uranus in the 5th.
 */

export interface LoveEntry {
  means: string;
  /** Do This (practical) */
  practical: string;
  /** Do This (empowering) */
  empowering: string;
}

const LOVE_LIBRARY: Record<string, LoveEntry> = {
  // ── 12th house (benefics: Sun, Venus) ──────────────────────────────────────
  SUN_12: {
    means: `Your identity is often hidden from you, and completely hidden from other people. It's hard to know who you are. Much of this comes from trauma. At some point it wasn't safe to be yourself, so your sense of self went underground. You're also too comfortable in solitude, so you don't seek out other people.`,
    practical: `Start at the surface. List your likes and dislikes. Then ask why, and where each one comes from. Keep going deeper, on every level of your life.`,
    empowering: `One of your main goals in this life is to know who you are, so that others can know you too. Push yourself to connect, even when solitude feels easier. The more you reveal yourself, the easier it is for the right person to find you.`,
  },
  VENUS_12: {
    means: `Your feelings about love are hidden. It's hard for you to know what matters to you in a relationship, and hard for others to understand it too. Because of that blind spot, narcissistic people take advantage. Your biggest lessons in love often come through painful, even traumatic, experiences. You're also too comfortable in solitude, so you don't put yourself out there.`,
    practical: `Do the self work. Dig deep with consistent shadow work. Get specific about what you need from a partner and say it out loud.`,
    empowering: `The pain held the lesson. Once you truly understand yourself, you become very hard to fool in love. Push yourself to make new connections, even when staying in feels safer.`,
  },

  // ── 1st, 5th & 7th houses (malefics: Pluto, Neptune, Uranus) ───────────────
  PLUTO_1: {
    means: `You come off far more intense than you intend, and it scares people off. You go too deep too fast. You're also attracted to people with a dark shadow side.`,
    practical: `Learn what triggers your intensity so you can turn it on and off when needed. Do the work to change who you're attracted to.`,
    empowering: `Your intensity isn't a flaw. Once you control it, it becomes an asset and draws the right people in.`,
  },
  PLUTO_5: {
    means: `You learn through transformational relationships. Without awareness, you attract power struggles and nightmarish sexual experiences. Attractions to people with a dark shadow side show up here too.`,
    practical: `Do shadow work alongside your dating life. Notice every shadow that comes up while dating and confront it in real time.`,
    empowering: `The more aware you become, the fewer terrible people you attract. Every lesson clears the path to the right one.`,
  },
  PLUTO_7: {
    means: `You attract power struggles in romantic relationships. Partners reveal a dark, scary side, and relationships turn nightmarish.`,
    practical: `Commit to serious shadow work. Ask where your trauma around relationships with other people began.`,
    empowering: `When you understand why you've attracted darkness, you stop attracting it.`,
  },
  NEPTUNE_1: {
    means: `People aren't clear on who you are, and often you aren't either. You come off as spacey or confused. That lack of clarity about what's important to you makes it hard for relationships to form. At times it becomes a toxic relationship with yourself, and that undermines any healthy romance.`,
    practical: `Do deep work on three questions. Who are you? What is your value? What are your gifts? Write the answers where you'll see them daily.`,
    empowering: `Embody the higher octave of Neptune: creativity, spirituality, and intuition. When you live there, people see you clearly, and so do you.`,
  },
  NEPTUNE_5: {
    means: `Rose colored glasses on. You attract tough lessons and toxic relationships because you see partners as you wish they were. General indulgence pulls you in too. Chasing sexual excitement over true partnership doesn't end well. Boundaries blur, and it's hard to see how two independent people come together in a healthy way.`,
    practical: `Don't wait for the second red flag. Act on the first one. Do inner work on what draws you to toxic people. Ask yourself why you may enjoy toxicity.`,
    empowering: `Channel this energy into creative pursuits. When the fun lives in your work and art, you stop chasing it in people who hurt you.`,
  },
  NEPTUNE_7: {
    means: `There's a total lack of clarity about partners, romantic or otherwise. People seem amazing at first. Then you realize they're exactly like everyone else you've dated who was terrible. Setting boundaries is hard, so toxic relationships repeat.`,
    practical: `Unravel the pattern. What signs did you miss? Why do they keep popping up? What insecurity hasn't been healed that pulls you toward these people?`,
    empowering: `Learn what healthy boundaries look like between two independent people. Once you see the pattern, you can't unsee it, and it loses its power over you.`,
  },
  URANUS_1: {
    means: `You march to the beat of your own drum. Some people read you as unstable, others as a genius. You'll attract someone different from who others think you should be dating.`,
    practical: `Make peace with how you are. Stop dating for other people's approval.`,
    empowering: `Find the healthy version of your uniqueness, the part that's truly yours, and lead with it.`,
  },
  URANUS_5: {
    means: `Past upsets in dating leave you hypervigilant and intense. You may also hold unique views around sexuality that you haven't fully come to terms with.`,
    practical: `Look back at the relationships that went sideways. What weren't you expecting? What blind spots contributed?`,
    empowering: `Release the hypervigilance by understanding what those upsets meant for you. Make peace with your views on sexuality. Then date from calm, not from alarm.`,
  },
  URANUS_7: {
    means: `Past upsets in love leave you hypervigilant in relationships, always braced for the next shock. You also feel lonely inside a relationship at times.`,
    practical: `Look at the relationships that went sideways and the blind spots behind them. Then explore your loneliness. Where does it come from? How are you contributing to it?`,
    empowering: `Notice where you isolate yourself when you don't need to. Closeness gets easier once you stop bracing for the next upset.`,
  },
};

/** The love copy for a birth-chart placement (Force 1 only), if the cheat code covers it */
export function getLoveEntry(planet: string | undefined, house: number | undefined, pillar: 1 | 2 | 3): LoveEntry | null {
  if (pillar !== 1 || !planet || !house) return null;
  return LOVE_LIBRARY[`${planet.toUpperCase()}_${house}`] ?? null;
}

/** Every placement the cheat code covers, as [planet, house] (for tests) */
export const LOVE_PLACEMENTS: Array<[string, number]> = Object.keys(LOVE_LIBRARY).map((k) => {
  const [planet, house] = k.split('_');
  return [planet.charAt(0) + planet.slice(1).toLowerCase(), Number(house)];
});

const LOVE_WORDS =
  /\b(love|relationships?|romance|romantic|dating|marriage|married|marry|soul ?mate|boyfriend|girlfriend|husband|wife|spouse|fianc[eé]e?|intimacy|partner(s|ship)?|meet(ing)? someone|(meet|find|finding|meeting) the one)\b/i;

/** Work uses of the same words: "I'd love to…", "client relationships", "business partner" */
const NOT_ROMANTIC =
  /\b(love to|(client|customer|business|work|brand|investor|professional) (relationships?|partners?(hip)?))\b/gi;

/** Whether the client's goal mentions love or relationships, so the love advice is highlighted */
export function goalMentionsLove(goalText: string): boolean {
  if (!goalText) return false;
  return LOVE_WORDS.test(goalText.replace(NOT_ROMANTIC, ''));
}
