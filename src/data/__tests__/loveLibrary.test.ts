import { describe, expect, it } from 'vitest';
import { getLoveEntry, goalMentionsLove, LOVE_PLACEMENTS } from '../loveLibrary';
import {
  PHEYDRUS_ANGULAR_HOUSES,
  PILLAR_1_MALEFICS,
  PILLAR_1_SOFT_SPOT_HOUSES,
  PILLAR_1_SOFT_SPOT_PLANETS,
} from '../../utils/data/diagnosticConstants';
import { applyKmsStyle } from '../../services/pdfExport/kmsStyle';
import { getFindingContent } from '../../services/diagnostic/findingContent';
import type { GradeItem } from '../../models/diagnostic';

describe('Relationships Cheat Code', () => {
  it('covers the 11 placements in the rubric', () => {
    expect(LOVE_PLACEMENTS.map(([p, h]) => `${p} ${h}`).sort()).toEqual(
      [
        'Sun 12', 'Venus 12',
        'Pluto 1', 'Pluto 5', 'Pluto 7',
        'Neptune 1', 'Neptune 5', 'Neptune 7',
        'Uranus 1', 'Uranus 5', 'Uranus 7',
      ].sort(),
    );
  });

  it.each(LOVE_PLACEMENTS)('%s in House %i is an F in Force 1, so it always appears in the report', (planet, house) => {
    const softSpot = PILLAR_1_SOFT_SPOT_PLANETS.has(planet) && PILLAR_1_SOFT_SPOT_HOUSES.has(house);
    const maleficAngular = PILLAR_1_MALEFICS.has(planet) && PHEYDRUS_ANGULAR_HOUSES.has(house);
    expect(softSpot || maleficAngular).toBe(true);
  });

  it.each(LOVE_PLACEMENTS)("reaches clients word for word (%s %i): the report's copy rules change nothing", (planet, house) => {
    const e = getLoveEntry(planet, house, 1)!;
    for (const text of [e.means, e.practical, e.empowering]) expect(applyKmsStyle(text)).toBe(text);
  });

  it('applies to birth-chart placements only, not transits or location', () => {
    expect(getLoveEntry('Pluto', 7, 1)).not.toBeNull();
    expect(getLoveEntry('Pluto', 7, 2)).toBeNull();
    expect(getLoveEntry('Pluto', 7, 3)).toBeNull();
    expect(getLoveEntry('Saturn', 7, 1)).toBeNull();
  });

  it('Uranus in House 7 stands on its own', () => {
    expect(getLoveEntry('Uranus', 7, 1)!.means).not.toMatch(/5th/);
  });
});

describe('goalMentionsLove', () => {
  it.each([
    'Find a loving relationship',
    'I want to meet someone and get married',
    'Attract my soulmate',
    'Grow my business and find a partner',
    'Heal my marriage',
    'Start dating again',
    'Find love and hit $10K months',
  ])('highlights for "%s"', (goal) => expect(goalMentionsLove(goal)).toBe(true));

  it.each([
    'Hit $10K months in my coaching business',
    "I'd love to quit my job and go full time",
    'Build better client relationships and raise prices',
    'Find a business partner for my agency',
    'Launch by my target date',
    '',
  ])('does not highlight for "%s"', (goal) => expect(goalMentionsLove(goal)).toBe(false));
});

describe('love advice on a finding', () => {
  const item: GradeItem = { source: 'Natal Venus in House 12 (Pisces)', pillar: 1, section: 'Natal Angular', planet: 'Venus', house: 12, grade: 'F', reason: '' };
  const ctx = (goalText: string) => ({ goal: 'career' as const, goalShort: '', goalText, transits: [] });

  it('is highlighted when the goal mentions love, and still shown (plain) when it does not', () => {
    expect(getFindingContent(item, ctx('Find my person, a real relationship'))!.love?.highlighted).toBe(true);
    const plain = getFindingContent(item, ctx('Hit $20K months'))!.love;
    expect(plain).not.toBeNull();
    expect(plain!.highlighted).toBe(false);
  });

  it('is absent for placements the rubric does not cover', () => {
    expect(getFindingContent({ ...item, planet: 'Saturn', house: 10 }, ctx('Find love')).love).toBeNull();
  });
});
