/**
 * The Relationships Cheat Code advice under a finding: what the placement
 * means for love and two "Do This" steps. Highlighted in rose when the
 * client's goal mentions love or relationships; otherwise shown plainly, in
 * the finding's own colours. Used by the report (and so its PDF) and the book.
 */

import type { FindingContent } from '../../services/diagnostic/findingContent';

const ROSE = '#F0A3C0';

export function LoveBlock({
  love,
  font = "'Inter', Arial, sans-serif",
  size = '0.72rem',
  /** The book gives the block its own page, which already names it */
  showHeading = true,
}: {
  love: NonNullable<FindingContent['love']>;
  font?: string;
  size?: string;
  showHeading?: boolean;
}) {
  const hi = love.highlighted;
  const text = { fontFamily: font, fontSize: size, color: '#DDD8F8', lineHeight: 1.7, margin: 0 };
  return (
    <div
      data-love-block={hi ? 'highlighted' : 'plain'}
      style={
        hi
          ? { marginTop: '12px', padding: '12px 14px', borderLeft: `3px solid ${ROSE}`, borderRadius: '3px', background: 'rgba(240,163,192,0.18)' }
          : { marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.08)' }
      }
    >
      {showHeading && (
        <div
          style={{
            fontFamily: font,
            fontSize: '0.66rem',
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: hi ? ROSE : '#A098C0',
            marginBottom: '6px',
          }}
        >
          {hi ? '💞 ' : ''}In Love &amp; Relationships
        </div>
      )}
      <p style={{ ...text, color: hi ? '#FFFFFF' : '#DDD8F8', margin: '0 0 6px' }}>{love.means}</p>
      {love.steps.map((step) => (
        <p key={step} style={text}>
          <strong style={{ color: '#16a34a' }}>✅ Do This:</strong> {step}
        </p>
      ))}
    </div>
  );
}
