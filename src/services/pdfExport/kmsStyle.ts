/**
 * KMS style enforcer for report copy.
 * Keeps output direct and removes banned punctuation/wording.
 */

export function applyKmsStyle(text: string): string {
  if (!text) return text;

  let out = text;

  // Hard rule: no em dashes.
  out = out.replace(/—/g, ' - ');

  // Remove watery adverbs.
  out = out.replace(/\bjust\b/gi, '');
  out = out.replace(/\bactually\b/gi, '');

  // Remove soft hedge words.
  out = out.replace(/\bprobably\b/gi, '');
  out = out.replace(/\bgenuinely\b/gi, '');
  out = out.replace(/\btends to\b/gi, 'often');

  // Replace weak contrast framing with direct statements.
  out = out.replace(/\b[Bb]ut\s+converting\b/g, 'Converting');
  out = out.replace(/\b[Tt]he question is whether\b/g, 'Question:');
  out = out.replace(/\b[Cc]an either\b/g, 'either');

  // Make common report phrasing more direct.
  out = out.replace(/\b[Bb]ased on your 90-day goal,\s*/g, '');
  out = out.replace(/\b[Tt]his period doesn't reward\b/g, 'This period punishes');
  out = out.replace(/\b[Tt]his address creates\b/g, 'This address adds');
  out = out.replace(/\b[Tt]his address forces\b/g, 'This address forces');
  out = out.replace(/\b[Tt]his address requires\b/g, 'This address requires');

  // Clean awkward double connectors left by edits (the capital pass below
  // starts each new sentence with a capital).
  out = out.replace(/\s+-\s+and\s+/g, '. ');
  out = out.replace(/\s+-\s+/g, '. ');

  // Prefer direct claim over negation-first framing.
  out = out.replace(/\b[Ii]t(?:\s+is|'s)\s+not\s+because\s+[^.?!]+[.?!]\s*[Ii]t(?:\s+is|'s)\s+because\s+/g, '');
  out = out.replace(/\b[Nn]ot\s+because\s+[^,.;:!?]+,\s*but\s+because\s+/g, 'Because ');

  // Clean spacing artifacts from removals.
  out = out.replace(/\s{2,}/g, ' ');
  out = out.replace(/\s+([,.;:!?])/g, '$1');
  out = out.trim();

  // Dashes turned into full stops, and removed words ("Just do it." -> "do it."),
  // can leave a sentence starting lowercase: every sentence starts with a
  // capital, except after an abbreviation (e.g., i.e., vs., etc.).
  out = out.replace(/(^|[.?!]\s+)([a-z])/g, (match: string, before: string, first: string, at: number) =>
    /\b(?:e\.g|i\.e|vs|etc)\.\s+$/i.test(out.slice(0, at + before.length)) ? match : before + first.toUpperCase(),
  );

  return out;
}
