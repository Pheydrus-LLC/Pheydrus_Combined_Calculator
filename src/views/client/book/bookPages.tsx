/**
 * The Invisible Forces report as a list of book pages. Both book viewers
 * (page-turning spreads on wide screens, swipeable pages on phones) show this
 * same list, so the content is written once.
 *
 * Every word comes from the same sources as the scrolling report
 * (reportCopy, findingContent, the data files), so the two never disagree.
 */

import type { ReactNode } from 'react';
import type { ConsolidatedResults } from '../../../models';
import type { ClientIntakeData } from '../../../models/clientIntake';
import { getReportContext } from '../../../services/diagnostic/reportContext';
import { getReportItems } from '../../../services/diagnostic/reportItems';
import { getFindingContent } from '../../../services/diagnostic/findingContent';
import { PILLAR_TITLES } from '../../../data/reportCopy';
import { PILLAR_RESOURCE_CARDS } from '../../../data/freeResources';
import { COST_OF_INACTION_TITLE } from '../../../data/costOfInaction';
import {
  CoverPage,
  BackCoverPage,
  ScorePage,
  ScoreMeaningPage,
  BeforeYouBeginPage,
  PatternPage,
  ForcesPage,
  ChapterOpenerPage,
  FindingPage,
  LoveFindingPage,
  SolutionOpenerPage,
  CostPage,
  RoadmapStepsPage,
  RoadmapPillarsPage,
  RepairKitIntroPage,
  RepairKitPage,
  CoachingPage,
  ContentsPage,
} from './BookPageContent';

export interface BookPage {
  id: string;
  /** Chapter name, shown in the header and the contents list */
  chapter: string;
  content: ReactNode;
  /** Covers and chapter title pages: artwork runs to the page edges, with no page frame or number */
  fullBleed?: boolean;
  /** Name in the table of contents, when it differs from `chapter` (e.g. "Chapter 4 · Your Solution") */
  contentsName?: string;
  /** Text starts at the top of the page, as in a printed book, rather than centred */
  alignTop?: boolean;
  /** This page's own line in the Table of Contents, under its chapter (lettered 1a, 1b… in numbered chapters) */
  section?: string;
}

export interface ContentsEntry {
  /** "1", "1a"; empty for unnumbered parts such as Your Score */
  code: string;
  title: string;
  /** Index of the page it opens */
  page: number;
  level: 'chapter' | 'section';
}

/** The Table of Contents is always exactly two pages (a spread on wide screens) */
const CONTENTS_PAGES = 2;
/** Height of a contents line, in section lines: chapter lines are taller */
const lineWeight = (e: ContentsEntry) => (e.level === 'chapter' ? 1.6 : 1);
/** Space the title and counts take at the top of the first contents page, in section lines */
const CONTENTS_HEADER_WEIGHT = 5;
/** Above this many section lines a contents page switches to its compact layout */
const CONTENTS_COMPACT_FROM = 20;

/**
 * Where to break the contents between its two pages: the point that makes
 * them closest in height (the first page also holds the title), moved up a
 * line rather than leave a chapter heading alone at the foot of page one.
 */
function contentsSplit(entries: ContentsEntry[]): number {
  const total = entries.reduce((sum, e) => sum + lineWeight(e), 0);
  let best = 1;
  let bestHeight = Infinity;
  let first = CONTENTS_HEADER_WEIGHT;
  entries.forEach((e, i) => {
    first += lineWeight(e);
    const taller = Math.max(first, total - (first - CONTENTS_HEADER_WEIGHT));
    if (i + 1 < entries.length && taller < bestHeight) {
      bestHeight = taller;
      best = i + 1;
    }
  });
  if (best > 1 && entries[best - 1].level === 'chapter') best--;
  return best;
}

/** Force methods that fit on the first roadmap page alongside the two steps */
const ROADMAP_FIRST_PAGE_PILLARS = 2;

export function buildBookPages(
  results: ConsolidatedResults,
  intake: ClientIntakeData,
  options: { onOpenReport?: () => void } = {},
): BookPage[] {
  const ctx = getReportContext(results, intake);
  const date = new Date(results.timestamp).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const risingSign = results.calculators.natalChart?.risingSign || results.calculators.transits?.risingSign;
  const findingCtx = { goal: ctx.goal, goalShort: ctx.goalShort, goalText: ctx.goalText, transits: ctx.transits };

  const pages: BookPage[] = [
    { id: 'cover', chapter: 'Cover', fullBleed: true, content: <CoverPage name={results.userInfo.name} /> },
    { id: 'score', chapter: 'Your Score', section: 'Your Alignment Score', content: <ScorePage ctx={ctx} date={date} /> },
    { id: 'score-meaning', chapter: 'Your Score', section: 'Reading Your Score', content: <ScoreMeaningPage ctx={ctx} /> },
    { id: 'before', chapter: 'Your Score', section: 'Before You Begin', content: <BeforeYouBeginPage /> },
    { id: 'pattern', chapter: 'Why This Happens', section: 'Why This Keeps Happening', content: <PatternPage /> },
    { id: 'forces', chapter: 'Why This Happens', section: 'The Three Invisible Forces', content: <ForcesPage /> },
  ];

  ([1, 2, 3] as const).forEach((n) => {
    const chapter = `Chapter ${n} · ${PILLAR_TITLES[n].title}`;
    const pillar = ctx.pillars[n - 1];
    const items = getReportItems(pillar);
    pages.push({ id: `pillar-${n}`, chapter, contentsName: `Chapter ${n} · Force ${n}, ${PILLAR_TITLES[n].title}`, fullBleed: true, content: <ChapterOpenerPage ctx={ctx} n={n} risingSign={risingSign} /> });
    items.forEach((item, i) => {
      const content = getFindingContent(item, findingCtx);
      pages.push({
        id: `pillar-${n}-finding-${i + 1}`,
        chapter,
        section: content.label,
        content: (
          <FindingPage
            content={content}
            item={item}
            pillarItems={pillar.items}
            n={n}
            position={i + 1}
            total={items.length}
          />
        ),
      });
      if (content.love) {
        pages.push({
          id: `pillar-${n}-finding-${i + 1}-love`,
          chapter,
          // The sign is already on the finding's own line just above
          section: `${content.label.replace(/\s*\([^)]*\)$/, '')} · In Love`,
          content: <LoveFindingPage content={content} n={n} />,
        });
      }
    });
  });

  pages.push(
    { id: 'solution', chapter: 'Your Solution', contentsName: 'Chapter 4 · Your Solution', fullBleed: true, content: <SolutionOpenerPage /> },
    { id: 'cost', chapter: 'Your Solution', section: COST_OF_INACTION_TITLE.replace(/\s*\(.*\)\s*$/, ''), content: <CostPage ctx={ctx} /> },
    { id: 'roadmap', chapter: 'Your Solution', section: 'Your Roadmap to Success', content: <RoadmapStepsPage pillarCount={ROADMAP_FIRST_PAGE_PILLARS} /> },
    { id: 'roadmap-pillars', chapter: 'Your Solution', alignTop: true, section: 'Your Roadmap, Force by Force', content: <RoadmapPillarsPage fromPillar={ROADMAP_FIRST_PAGE_PILLARS} /> },
    { id: 'kit', chapter: 'Your Invisible Forces Repair Kit', contentsName: 'Chapter 5 · Your Invisible Forces Repair Kit', section: 'Inside Your Kit', content: <RepairKitIntroPage /> },
    ...PILLAR_RESOURCE_CARDS.map((card, i) => ({ id: `kit-${i + 1}`, chapter: 'Your Invisible Forces Repair Kit', section: card.label, content: <RepairKitPage index={i} /> })),
    { id: 'coaching', chapter: 'Beyond the Report', contentsName: 'Chapter 6 · Beyond the Report', section: 'Book Your 15-Minute Call', content: <CoachingPage /> },
    { id: 'back-cover', chapter: 'Not The End', content: <BackCoverPage onOpenReport={options.onOpenReport} /> },
  );
  return withContentsPages(pages);
}

const chapterNumber = (label: string) => label.match(/^Chapter (\d+) · /)?.[1] ?? '';
const letter = (i: number) => String.fromCharCode(97 + i);

/**
 * Every chapter of the book and, under it, each of its parts: the numbered
 * chapters' parts are lettered (1a, 1b…), so clients see how much is inside.
 * Page indexes are those of `pages` as given.
 */
export function buildContents(pages: BookPage[]): ContentsEntry[] {
  const entries: ContentsEntry[] = [];
  let chapter = '';
  let no = '';
  let parts = 0;
  pages.forEach((page, i) => {
    if (page.id === 'cover' || page.chapter === 'Table of Contents') return;
    if (page.chapter !== chapter) {
      chapter = page.chapter;
      const label = page.contentsName ?? page.chapter;
      no = chapterNumber(label);
      parts = 0;
      entries.push({ code: no, title: no ? label.replace(/^Chapter \d+ · /, '') : label, page: i, level: 'chapter' });
    }
    if (page.section) {
      entries.push({ code: no ? `${no}${letter(parts)}` : '', title: page.section, page: i, level: 'section' });
      parts++;
    }
  });
  return entries;
}

/** Puts the Table of Contents, always two pages, straight after the cover */
function withContentsPages(pages: BookPage[]): BookPage[] {
  const [cover, ...rest] = pages;
  const entries = buildContents(pages);
  const pageCount = CONTENTS_PAGES;
  // The contents pages push every later page along by their own number
  const shifted = entries.map((e) => ({ ...e, page: e.page + pageCount }));
  const split = contentsSplit(shifted);
  const halves = [shifted.slice(0, split), shifted.slice(split)];
  const weightOf = (list: ContentsEntry[], header: number) => list.reduce((sum, e) => sum + lineWeight(e), header);
  const totals = {
    chapters: entries.filter((e) => e.level === 'chapter' && e.code).length,
    sections: entries.filter((e) => e.level === 'section').length,
    pages: pages.length + pageCount,
  };
  const contents: BookPage[] = Array.from({ length: pageCount }, (_, p) => ({
    id: p === 0 ? 'contents' : `contents-${p + 1}`,
    chapter: 'Table of Contents',
    alignTop: true,
    content: (
      <ContentsPage
        entries={halves[p]}
        totals={p === 0 ? totals : undefined}
        continued={p > 0}
        compact={weightOf(halves[p], p === 0 ? CONTENTS_HEADER_WEIGHT : 0) > CONTENTS_COMPACT_FROM}
      />
    ),
  }));
  return [cover, ...contents, ...rest];
}
