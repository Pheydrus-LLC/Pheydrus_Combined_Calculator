import { describe, expect, it } from 'vitest';
import { buildBookPages, buildContents } from '../bookPages';
import { DEMO_INTAKE, DEMO_RESULTS } from '../../../../data/demoClientReport';
import { getReportItems } from '../../../../services/diagnostic/reportItems';
import { PILLAR_RESOURCE_CARDS } from '../../../../data/freeResources';

const pages = buildBookPages(DEMO_RESULTS, DEMO_INTAKE);

describe('book pages', () => {
  it('opens on the cover and closes on the back cover', () => {
    expect(pages[0].id).toBe('cover');
    expect(pages[pages.length - 1].id).toBe('back-cover');
  });

  it('gives every page a unique id', () => {
    expect(new Set(pages.map((p) => p.id)).size).toBe(pages.length);
  });

  it('has an opener plus one page per finding for every pillar, in pillar order', () => {
    for (const n of [1, 2, 3] as const) {
      const findings = getReportItems(DEMO_RESULTS.diagnostic!.pillars[n - 1]);
      const ids = pages.filter((p) => p.id.startsWith(`pillar-${n}`) && !p.id.endsWith('-love')).map((p) => p.id);
      expect(ids).toEqual([`pillar-${n}`, ...findings.map((_, i) => `pillar-${n}-finding-${i + 1}`)]);
    }
    const order = pages.map((p) => p.id);
    expect(order.indexOf('pillar-1')).toBeLessThan(order.indexOf('pillar-2'));
    expect(order.indexOf('pillar-2')).toBeLessThan(order.indexOf('pillar-3'));
  });

  it('includes every Repair Kit card and the booking page', () => {
    for (let i = 1; i <= PILLAR_RESOURCE_CARDS.length; i++) expect(pages.some((p) => p.id === `kit-${i}`)).toBe(true);
    expect(pages.some((p) => p.id === 'coaching')).toBe(true);
  });

  it('keeps each chapter in one continuous run, so the contents list makes sense', () => {
    const seen: string[] = [];
    for (const p of pages) {
      if (seen[seen.length - 1] !== p.chapter) {
        expect(seen).not.toContain(p.chapter);
        seen.push(p.chapter);
      }
    }
  });

  it('puts the Table of Contents straight after the cover', () => {
    expect(pages[1].id).toBe('contents');
    expect(pages[1].chapter).toBe('Table of Contents');
  });

  it('lists every chapter and every part of the report, lettered within numbered chapters', () => {
    const entries = buildContents(pages);
    const chapters = entries.filter((e) => e.level === 'chapter').map((e) => e.code);
    expect(chapters).toEqual(['', '', '1', '2', '3', '4', '5', '6', '']);
    // Every page with its own contents line is listed, and points at that page
    pages.forEach((p, i) => {
      if (p.section) expect(entries.some((e) => e.level === 'section' && e.page === i && e.title === p.section)).toBe(true);
    });
    const ch1 = entries.filter((e) => e.level === 'section' && e.code.startsWith('1'));
    expect(ch1.map((e) => e.code)).toEqual(ch1.map((_, i) => `1${String.fromCharCode(97 + i)}`));
  });

  it('follows a finding the Relationships Cheat Code covers with its love page, listed in the contents', () => {
    const love = pages.filter((p) => p.id.endsWith('-love'));
    // The demo client has Uranus and Neptune in the 5th
    expect(love.length).toBeGreaterThan(0);
    for (const page of love) {
      const i = pages.indexOf(page);
      expect(pages[i - 1].id).toBe(page.id.replace(/-love$/, ''));
      expect(buildContents(pages).some((e) => e.page === i && e.title.endsWith('· In Love'))).toBe(true);
    }
  });

  it('keeps the Table of Contents to exactly two pages, even for a report full of findings', () => {
    const planets = ['Pluto', 'Saturn', 'Uranus', 'Mars', 'Neptune', 'Sun', 'Moon', 'Venus', 'Jupiter'];
    const heavy = structuredClone(DEMO_RESULTS);
    heavy.diagnostic!.pillars.forEach((pillar, i) => {
      pillar.items = planets.map((planet, h) => ({
        source: `${planet} in House ${h + 1}`,
        pillar: (i + 1) as 1 | 2 | 3,
        section: 'Natal Angular',
        planet,
        house: [1, 5, 7, 12, 1, 12, 7, 12, 5][h],
        grade: 'F' as const,
        reason: '',
      }));
    });
    for (const report of [pages, buildBookPages(heavy, DEMO_INTAKE)]) {
      const contents = report.filter((p) => p.chapter === 'Table of Contents');
      expect(contents.map((p) => p.id)).toEqual(['contents', 'contents-2']);
      expect(report.indexOf(contents[0])).toBe(1);
    }
  });
});
