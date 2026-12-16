/**
 * POST /api/store-results
 * Called immediately after runAllCalculators() succeeds on the frontend.
 * Saves the full report to Vercel Blob, posts a Slack notification,
 * adds the subscriber to Flodesk, and appends a row to Google Sheets.
 *
 * Required env vars:
 *   BLOB_PUBLIC_READ_WRITE_TOKEN_READ_WRITE_TOKEN              — from Vercel Blob dashboard
 *   SLACK_WEBHOOK_URL                  — Slack Incoming Webhook URL
 *   APP_URL                            — e.g. https://yourapp.vercel.app
 *
 * Optional env vars:
 *   FLODESK_API_KEY                    — Flodesk API key
 *   FLODESK_ENABLE_STORE_RESULTS_SYNC  — Set to "true" to enable Flodesk sync from /api/store-results (default: disabled)
 *   FLODESK_CALCULATOR_USED_SEGMENT_ID — Flodesk "Calculator-Used" segment ID (preferred)
 *   FLODESK_CALCULATOR_USED_SEGMENT_NAME — Flodesk segment name lookup (default: Calculator-Used)
 *   FLODESK_CALCULATOR_SEGMENT_ID      — Legacy fallback for old calculator segment config
 *
 * Google Sheets env vars (all required to enable):
 *   GOOGLE_SHEETS_SPREADSHEET_ID       — The spreadsheet ID from the Google Sheets URL
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL       — Service account email (e.g. name@project.iam.gserviceaccount.com)
 *   GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY — Private key from service account JSON (\\n escaped)
 *   GOOGLE_SHEETS_TAB_NAME             — Sheet tab name (default: "Submissions")
 */

import { randomUUID } from 'crypto';
import { put } from '@vercel/blob';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { google } from 'googleapis';

interface UserInfo {
  name?: string;
  dateOfBirth?: string;
  timeOfBirth?: string;
  birthLocation?: string;
  currentLocation?: string;
  address?: string;
}

interface Results {
  userInfo?: UserInfo;
  calculators?: {
    natalChart?: { risingSign?: string } | null;
    transits?: { risingSign?: string } | null;
  };
  diagnostic?: {
    finalGrade?: string;
    score?: number;
    pillars?: Array<{ items?: GradeItem[] }>;
  };
}

interface GradeItem {
  source: string;
  section: string;
  planet?: string;
  house?: number;
  grade: string;
}

interface Intake {
  marketingConsent?: boolean;
  tosConsent?: boolean;
  desiredOutcome?: string;
  obstacle?: string;
  currentSituation?: string;
  yearlyIncome?: string;
  preferredSolution?: string;
  phone?: string;
  patternYear?: string;
  priorHelp?: string[];
  addressMoveDate?: string;
  additionalNotes?: string;
}

interface FlodeskSegment {
  id?: string;
  name?: string;
}

function maskEmail(email: string): string {
  const [localPart, domain = ''] = email.split('@');
  if (!localPart || !domain) return 'unknown';
  const visible = localPart.slice(0, Math.min(2, localPart.length));
  return `${visible}***@${domain}`;
}

function normalizeSegmentId(rawValue: string | undefined): string | null {
  if (!rawValue) return null;

  const trimmed = rawValue.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/segment\/([^/?#]+)/i);
  if (urlMatch) return urlMatch[1];

  return trimmed;
}

function getCalculatorUsedSegmentConfig(): { id: string | null; source: string | null } {
  const preferred = process.env.FLODESK_CALCULATOR_USED_SEGMENT_ID;
  if (preferred) {
    return { id: normalizeSegmentId(preferred), source: 'FLODESK_CALCULATOR_USED_SEGMENT_ID' };
  }

  return { id: null, source: null };
}

function parseFlodeskSegments(payload: unknown): FlodeskSegment[] {
  if (Array.isArray(payload)) return payload as FlodeskSegment[];

  if (payload && typeof payload === 'object') {
    const p = payload as Record<string, unknown>;
    if (Array.isArray(p['data'])) return p['data'] as FlodeskSegment[];
    if (Array.isArray(p['segments'])) return p['segments'] as FlodeskSegment[];
  }

  return [];
}

async function resolveCalculatorUsedSegment(
  apiKey: string
): Promise<{ id: string | null; source: string | null }> {
  const configured = getCalculatorUsedSegmentConfig();
  if (configured.id) return configured;

  const segmentName = (process.env.FLODESK_CALCULATOR_USED_SEGMENT_NAME || 'Calculator-Used')
    .trim()
    .toLowerCase();

  try {
    const res = await fetch('https://api.flodesk.com/v1/segments', {
      method: 'GET',
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    });

    if (!res.ok) {
      const text = await res.text();
      console.warn(
        `[store-results] Failed to fetch Flodesk segments for Calculator-Used lookup (${res.status}): ${text}`
      );
    } else {
      const payload = (await res.json()) as unknown;
      const segments = parseFlodeskSegments(payload);
      const matched = segments.find(
        (segment) =>
          typeof segment?.name === 'string' && segment.name.trim().toLowerCase() === segmentName
      );

      if (matched?.id) {
        return {
          id: matched.id,
          source: 'FLODESK_CALCULATOR_USED_SEGMENT_NAME',
        };
      }
    }
  } catch (err) {
    console.warn('[store-results] Flodesk segment lookup threw error:', err);
  }

  const legacy = process.env.FLODESK_CALCULATOR_SEGMENT_ID;
  if (legacy) {
    console.warn(
      '[store-results] Falling back to legacy FLODESK_CALCULATOR_SEGMENT_ID (recommended: use FLODESK_CALCULATOR_USED_SEGMENT_ID or FLODESK_CALCULATOR_USED_SEGMENT_NAME).'
    );
    return { id: normalizeSegmentId(legacy), source: 'FLODESK_CALCULATOR_SEGMENT_ID' };
  }

  return { id: null, source: null };
}

// ── Vercel Blob ───────────────────────────────────────────────────────────────

async function blobPut(pathname: string, body: string): Promise<string> {
  const token = process.env.BLOB_PUBLIC_READ_WRITE_TOKEN_READ_WRITE_TOKEN;
  if (!token) throw new Error('BLOB_PUBLIC_READ_WRITE_TOKEN_READ_WRITE_TOKEN not set');
  const { url } = await put(pathname, body, {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: false,
    token,
  });
  return url;
}

// ── Slack notification ────────────────────────────────────────────────────────

async function postToSlack(
  name: string,
  email: string,
  results: Results,
  resultsUrl: string | null
): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const grade = results?.diagnostic?.finalGrade ?? '?';
  const score = results?.diagnostic?.score ?? '?';

  const blocks = [
    {
      type: 'header',
      text: { type: 'plain_text', text: '📊 New Pheydrus Report Submitted', emoji: true },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Name:*\n${name || '—'}` },
        { type: 'mrkdwn', text: `*Email:*\n${email}` },
        { type: 'mrkdwn', text: `*Overall Grade:*\n${grade}  (${score}/100)` },
      ],
    },
    { type: 'divider' },
    ...(resultsUrl
      ? [
          {
            type: 'section',
            text: { type: 'mrkdwn', text: `*<${resultsUrl}|View Full Report →>*` },
          },
        ]
      : []),
  ];

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blocks }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Slack post failed (${res.status}): ${text}`);
  }
}

// ── Flodesk ───────────────────────────────────────────────────────────────────

async function addToFlodesk(
  name: string,
  email: string,
  marketingConsent: boolean | undefined
): Promise<void> {
  const flodeskSyncEnabled = process.env.FLODESK_ENABLE_STORE_RESULTS_SYNC === 'true';
  const maskedEmail = maskEmail(email);
  if (!flodeskSyncEnabled) {
    console.info(
      `[store-results] Flodesk sync skipped for ${maskedEmail}: FLODESK_ENABLE_STORE_RESULTS_SYNC is not "true"`
    );
    return;
  }

  const apiKey = process.env.FLODESK_API_KEY;
  if (!apiKey) {
    console.info(`[store-results] Flodesk sync skipped for ${maskedEmail}: FLODESK_API_KEY not set`);
    return;
  }

  if (!marketingConsent) {
    console.info(
      `[store-results] Flodesk sync skipped for ${maskedEmail}: marketing consent not granted`
    );
    return;
  }

  const [firstName, ...rest] = name.split(' ');
  const lastName = rest.join(' ');

  const { id: segmentId, source: segmentSource } = await resolveCalculatorUsedSegment(apiKey);
  const body: Record<string, unknown> = { email, first_name: firstName, last_name: lastName };
  if (segmentId) body['segment_ids'] = [segmentId];

  if (segmentId && segmentSource) {
    console.info(
      `[store-results] Flodesk sync starting for ${maskedEmail}: Calculator-Used segment ${segmentId} via ${segmentSource}`
    );
  } else {
    console.info(
      `[store-results] Flodesk sync starting for ${maskedEmail}: no Calculator-Used segment configured, subscriber will be upserted only`
    );
  }

  const res = await fetch('https://api.flodesk.com/v1/subscribers', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    console.warn(`[store-results] Flodesk sync failed for ${maskedEmail}:`, res.status, text);
    return;
  }

  if (segmentId) {
    console.info(
      `[store-results] Flodesk sync complete for ${maskedEmail}: added to Calculator-Used segment ${segmentId}`
    );
  } else {
    console.info(
      `[store-results] Flodesk sync complete for ${maskedEmail}: subscriber saved without segment`
    );
  }
}

// ── Google Sheets ─────────────────────────────────────────────────────────────

function extractPostalCode(address: string | undefined): string {
  if (!address) return '';
  const parts = address.split(',').map((p) => p.trim());
  return parts[parts.length - 1] ?? '';
}

// Force cells per pillar in the sheet; extra headlines are joined into the last cell
const FORCE_SLOTS = 3;

const GRADE_ORDER: Record<string, number> = { F: 0, C: 1, A: 2 };

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
}

/**
 * A pillar's report headlines as "Saturn in 1st", always FORCE_SLOTS cells.
 * Same picks and order as the report (src/services/diagnostic/reportItems.ts):
 * F, C and A findings, each planet once, F before C before A.
 */
function forceCells(items: GradeItem[] | undefined): string[] {
  const seen = new Set<string>();
  const headlines = (items ?? [])
    .filter((i) => {
      if (!(i.grade in GRADE_ORDER) || !i.planet || !i.house) return false;
      if (seen.has(i.planet)) return false;
      seen.add(i.planet);
      return true;
    })
    .sort((a, b) => GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade])
    .map((i) => `${i.planet} in ${ordinal(i.house!)}`);
  const cells = headlines.slice(0, FORCE_SLOTS - 1);
  cells.push(headlines.slice(FORCE_SLOTS - 1).join('; '));
  while (cells.length < FORCE_SLOTS) cells.push('');
  return cells;
}

/** The number in a Life Cycle ("Life Cycle Year 2") or Address ("L3: 9") finding. */
function sectionNumber(results: Results, section: string): string {
  const item = (results.diagnostic?.pillars ?? [])
    .flatMap((p) => p.items ?? [])
    .find((i) => i.section === section);
  return item?.source.match(/(\d+)$/)?.[1] ?? '';
}

async function appendToGoogleSheet(
  name: string,
  email: string,
  results: Results,
  intake: Intake,
  resultsUrl: string | null,
  addressCountry?: string
): Promise<void> {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  const jsonBase64 = process.env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64;

  if (!spreadsheetId || !jsonBase64) {
    console.info('[store-results] Google Sheets sync skipped: missing env vars');
    return;
  }

  const credentials = JSON.parse(Buffer.from(jsonBase64, 'base64').toString('utf-8')) as Record<string, unknown>;
  const tabName = process.env.GOOGLE_SHEETS_TAB_NAME || 'Submissions';
  const userInfo = results.userInfo ?? {};

  const row = [
    new Date().toISOString(),
    name || userInfo.name || '',
    email,
    intake.phone || '',
    userInfo.dateOfBirth || '',
    userInfo.timeOfBirth || '',
    userInfo.birthLocation || '',
    userInfo.currentLocation || '',
    userInfo.address || '',
    extractPostalCode(userInfo.address),
    results.diagnostic?.finalGrade ?? '',
    results.diagnostic?.score ?? '',
    intake.desiredOutcome || '',
    intake.obstacle || '',
    intake.currentSituation || '',
    intake.preferredSolution || '',
    Array.isArray(intake.priorHelp) ? intake.priorHelp.join(', ') : '',
    intake.patternYear || '',
    intake.addressMoveDate || '',
    intake.additionalNotes || '',
    intake.marketingConsent ? 'Yes' : 'No',
    addressCountry || '',
    intake.tosConsent ? 'Yes' : 'No',
    resultsUrl || '',
    results.calculators?.natalChart?.risingSign ?? results.calculators?.transits?.risingSign ?? '',
    intake.yearlyIncome || '',
    ...[0, 1, 2].flatMap((n) => forceCells(results.diagnostic?.pillars?.[n]?.items)),
    sectionNumber(results, 'Life Cycle'),
    sectionNumber(results, 'Address'),
  ];

  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const sheets = google.sheets({ version: 'v4', auth });

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [row] },
  });

  console.info(`[store-results] Google Sheets row appended for ${maskEmail(email)}`);
}

// ── GoHighLevel ───────────────────────────────────────────────────────────────

async function addToGoHighLevel(
  name: string,
  email: string,
  intake: Intake,
  results: Results
): Promise<void> {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;
  const maskedEmail = maskEmail(email);

  if (!apiKey || !locationId) {
    console.info('[store-results] GHL sync skipped: GHL_API_KEY or GHL_LOCATION_ID not set');
    return;
  }

  const [firstName, ...rest] = name.trim().split(' ');
  const lastName = rest.join(' ');

  const body: Record<string, unknown> = {
    locationId,
    email,
    firstName: firstName || '',
    lastName: lastName || '',
    phone: intake.phone || undefined,
    customFields: [
      { key: 'grade', field_value: results.diagnostic?.finalGrade ?? '' },
      { key: 'score', field_value: String(results.diagnostic?.score ?? '') },
      {
        key: 'rising_sign_field',
        field_value:
          results.calculators?.natalChart?.risingSign ?? results.calculators?.transits?.risingSign ?? '',
      },
      { key: 'desired_outcome', field_value: intake.desiredOutcome || '' },
      { key: 'obstacle', field_value: intake.obstacle || '' },
      { key: 'current_situation', field_value: intake.currentSituation || '' },
      { key: 'yearly_income', field_value: intake.yearlyIncome || '' },
      { key: 'preferred_solution', field_value: intake.preferredSolution || '' },
      { key: 'pattern_year', field_value: intake.patternYear || '' },
      { key: 'prior_help', field_value: Array.isArray(intake.priorHelp) ? intake.priorHelp.join(', ') : '' },
    ].filter((f) => f.field_value !== ''),
  };

  // Upsert rather than create, so a returning client (or a contact GHL already has from
  // another source) is updated instead of rejected as a duplicate.
  const contactRes = await fetch('https://services.leadconnectorhq.com/contacts/upsert', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Version: '2021-07-28',
    },
    body: JSON.stringify(body),
  });

  if (!contactRes.ok) {
    const text = await contactRes.text();
    console.warn(`[store-results] GHL sync failed for ${maskedEmail}:`, contactRes.status, text);
    return;
  }

  const contactData = (await contactRes.json()) as { new?: boolean; contact?: { id?: string } };
  const contactId = contactData?.contact?.id;
  console.info(
    `[store-results] GHL contact ${contactData?.new === false ? 'updated' : 'created'} for ${maskedEmail}`
  );

  // Tag separately: the add-tags endpoint appends, so a returning contact keeps its existing tags
  if (contactId) {
    const tagRes = await fetch(`https://services.leadconnectorhq.com/contacts/${contactId}/tags`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Version: '2021-07-28',
      },
      body: JSON.stringify({ tags: ['Calculator Submission'] }),
    });
    if (!tagRes.ok) {
      const text = await tagRes.text();
      console.warn(`[store-results] GHL tag failed for ${maskedEmail}:`, tagRes.status, text);
    }
  }

  // Resolve pipeline + stage (env var override, otherwise dynamic lookup by name)
  let pipelineId: string | null = process.env.GHL_PIPELINE_ID ?? null;
  let stageId: string | null = process.env.GHL_STAGE_ID ?? null;

  if (!pipelineId || !stageId) {
    const plRes = await fetch(
      `https://services.leadconnectorhq.com/opportunities/pipelines?locationId=${locationId}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Version: '2021-07-28',
        },
      }
    );

    if (plRes.ok) {
      const plData = (await plRes.json()) as {
        pipelines?: Array<{
          id: string;
          name: string;
          stages: Array<{ id: string; name: string }>;
        }>;
      };
      const pipeline = plData.pipelines?.find(
        (p) => p.name.toLowerCase() === 'sales pipeline'
      );
      const stage = pipeline?.stages.find(
        (s) => s.name.toLowerCase() === 'new lead'
      );
      pipelineId = pipeline?.id ?? null;
      stageId = stage?.id ?? null;
    } else {
      console.warn(`[store-results] GHL pipeline lookup failed: ${plRes.status}`);
    }
  }

  if (!pipelineId || !stageId || !contactId) {
    console.warn(
      `[store-results] GHL opportunity skipped for ${maskedEmail}: could not resolve pipeline/stage/contactId`
    );
    return;
  }

  const oppRes = await fetch('https://services.leadconnectorhq.com/opportunities/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Version: '2021-07-28',
    },
    body: JSON.stringify({
      locationId,
      pipelineId,
      pipelineStageId: stageId,
      contactId,
      name: name || email,
      status: 'open',
    }),
  });

  if (!oppRes.ok) {
    const text = await oppRes.text();
    console.warn(`[store-results] GHL opportunity failed for ${maskedEmail}:`, oppRes.status, text);
    return;
  }

  console.info(`[store-results] GHL opportunity created for ${maskedEmail}`);
}

// ── Handler ───────────────────────────────────────────────────────────────────

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, email, results, intake, addressCountry } = (req.body ?? {}) as {
    name?: string;
    email?: string;
    results?: Results;
    intake?: Intake;
    addressCountry?: string;
  };

  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email required' });
  }
  if (!results || !intake) {
    return res.status(400).json({ error: 'results and intake required' });
  }

  const displayName = name ?? '';
  const id = randomUUID();

  // Try to save to Blob — if it fails, still send Slack without the link
  let resultsUrl: string | null = null;
  let blobDebug: string | null = null;
  try {
    await blobPut(
      `results/${id}.json`,
      JSON.stringify({
        results,
        intake,
        name: displayName,
        email,
        storedAt: new Date().toISOString(),
      })
    );
    const appUrl =
      process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);
    if (appUrl) {
      resultsUrl = `${appUrl}/client/results?id=${id}`;
    } else {
      console.warn(
        '[store-results] Neither APP_URL nor VERCEL_URL is set — cannot build results link'
      );
    }
  } catch (blobErr) {
    blobDebug = blobErr instanceof Error ? blobErr.message : String(blobErr);
    console.error('[store-results] Blob save failed (continuing):', blobErr);
  }

  try {
    await Promise.all([
      postToSlack(displayName, email, results, resultsUrl),
      addToFlodesk(displayName, email, intake.marketingConsent),
      appendToGoogleSheet(displayName, email, results, intake, resultsUrl, addressCountry),
      addToGoHighLevel(displayName, email, intake, results),
    ]);
    return res.status(200).json({ ok: true, id, blobDebug });
  } catch (err) {
    console.error('[store-results] Failed:', err);
    return res.status(500).json({ error: 'Failed to post results' });
  }
}
