/**
 * Cloudflare Pages Function: /api/leaderboard
 * Binding required in Cloudflare Pages Dashboard -> Settings -> Functions -> KV namespace bindings:
 *   Variable name: LEADERBOARD_KV
 */

interface KVNamespace {
  get(key: string, options?: { type?: 'text' | 'json' }): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

interface Env {
  LEADERBOARD_KV?: KVNamespace;
}

interface PagesContext {
  request: Request;
  env: Env;
}

interface LeaderboardEntry {
  id: string;
  nick: string;
  score: number;
  maxCombo: number;
  distance: number;
  createdAt: string;
}

const MAX_ENTRIES = 20;
const MAX_REALISTIC_SCORE = 5_000_000;
const MAX_REALISTIC_DISTANCE = 250_000;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function getUtcMonthKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      ...CORS_HEADERS,
    },
  });
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

function sanitizeNick(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const cleaned = input
    .trim()
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 16) return null;
  return cleaned;
}

function validateNonNegativeInt(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    return null;
  }
  if (value < 0 || value > max) return null;
  return value;
}

async function readMonthlyEntries(kv: KVNamespace, month: string): Promise<LeaderboardEntry[]> {
  const key = `leaderboard:${month}`;
  const raw = await kv.get(key, { type: 'json' });
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is LeaderboardEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LeaderboardEntry).nick === 'string' &&
        typeof (item as LeaderboardEntry).score === 'number'
    )
    .sort((a, b) => b.score - a.score || b.distance - a.distance)
    .slice(0, MAX_ENTRIES);
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const kv = context.env.LEADERBOARD_KV;
  if (!kv) {
    return jsonResponse({ error: 'LEADERBOARD_KV binding is not configured.' }, 503);
  }

  const url = new URL(context.request.url);
  const requestedMonth = url.searchParams.get('month');
  const month = requestedMonth && MONTH_REGEX.test(requestedMonth) ? requestedMonth : getUtcMonthKey();

  const entries = await readMonthlyEntries(kv, month);
  return jsonResponse({ month, entries }, 200);
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const kv = context.env.LEADERBOARD_KV;
  if (!kv) {
    return jsonResponse({ error: 'LEADERBOARD_KV binding is not configured.' }, 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await context.request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const nick = sanitizeNick(body.nick);
  if (!nick) {
    return jsonResponse(
      { error: 'Nick musi mieć 2–16 znaków (tylko litery, cyfry, spacja, -, _).' },
      400
    );
  }

  const score = validateNonNegativeInt(body.score, MAX_REALISTIC_SCORE);
  const maxCombo = validateNonNegativeInt(body.maxCombo, MAX_REALISTIC_SCORE);
  const distance = validateNonNegativeInt(body.distance, MAX_REALISTIC_DISTANCE);

  if (score === null || maxCombo === null || distance === null) {
    return jsonResponse({ error: 'Nieprawidłowe wartości liczbowe wyniku.' }, 400);
  }

  if (maxCombo > score) {
    return jsonResponse({ error: 'Niespójne dane combo i wyniku.' }, 400);
  }

  const month = getUtcMonthKey();
  const entries = await readMonthlyEntries(kv, month);

  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const newEntry: LeaderboardEntry = {
    id,
    nick,
    score,
    maxCombo,
    distance,
    createdAt: new Date().toISOString(),
  };

  entries.push(newEntry);
  entries.sort((a, b) => b.score - a.score || b.distance - a.distance);
  const top20 = entries.slice(0, MAX_ENTRIES);

  await kv.put(`leaderboard:${month}`, JSON.stringify(top20));

  const rankIndex = top20.findIndex((e) => e.id === id);

  return jsonResponse(
    {
      month,
      entries: top20,
      rank: rankIndex >= 0 ? rankIndex + 1 : null,
    },
    200
  );
}
