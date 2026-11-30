/**
 * The nine personal years in a row, with the client's current year marked,
 * so the Life Cycle finding shows where they are in the whole 1-9 cycle.
 * Colours follow the grading: pressure years red, the supportive year green,
 * the rest neutral. Display only; the grade and score come from the grader.
 */

import type { GradeItem } from '../../models/diagnostic';
import { LIFE_CYCLE_A_YEARS, LIFE_CYCLE_F_YEARS } from '../../utils/data/diagnosticConstants';

const TONE = {
  F: { border: '#F87171', bg: 'rgba(248,113,113,0.14)', text: '#F87171' },
  A: { border: '#4ADE80', bg: 'rgba(74,222,128,0.14)', text: '#4ADE80' },
  Neutral: { border: '#8E88B0', bg: 'rgba(160,152,192,0.12)', text: '#B8B2D8' },
};

const toneOf = (year: number) => (LIFE_CYCLE_F_YEARS.has(year) ? TONE.F : LIFE_CYCLE_A_YEARS.has(year) ? TONE.A : TONE.Neutral);

/** The year the grader recorded, from "Life Cycle Year N" */
function lifeCycleYear(item: GradeItem): number | null {
  const n = Number(item.source.match(/Year (\d)/)?.[1]);
  return n >= 1 && n <= 9 ? n : null;
}

export function LifeCycleStrip({ item, font = "'Inter', Arial, sans-serif" }: { item: GradeItem; font?: string }) {
  const current = lifeCycleYear(item);
  if (!current) return null;
  return (
    <div style={{ margin: '4px 0 12px' }}>
      <div role="img" aria-label={`Your 9-year cycle: you are in Year ${current} of 9`} style={{ display: 'flex', gap: '4px' }}>
        {Array.from({ length: 9 }, (_, i) => i + 1).map((year) => {
          const t = toneOf(year);
          const here = year === current;
          return (
            <div
              key={year}
              style={{
                flex: 1,
                height: here ? '34px' : '26px',
                alignSelf: 'flex-end',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '3px',
                border: `${here ? 2 : 1}px solid ${t.border}`,
                background: here ? t.bg : 'transparent',
                opacity: here ? 1 : 0.55,
                fontFamily: font,
                fontSize: here ? '0.95rem' : '0.72rem',
                fontWeight: 700,
                color: t.text,
              }}
            >
              {year}
            </div>
          );
        })}
      </div>
      <div style={{ fontFamily: font, fontSize: '0.66rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#A098C0', marginTop: '6px' }}>
        Your 9-year cycle · You are in Year {current}
      </div>
    </div>
  );
}
