import type { LeaderboardEntry, LeaderboardResponse } from '../types';

const NICK_STORAGE_KEY = 'alpine_flow_player_nick';
const LOCAL_BOARD_PREFIX = 'alpine_flow_local_lb_';

const CUSTOM_API_URL = (import.meta.env.VITE_LEADERBOARD_API_URL || '').trim().replace(/\/$/, '');
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

function getApiBaseUrl(): string {
  return CUSTOM_API_URL ? `${CUSTOM_API_URL}/api/leaderboard` : '/api/leaderboard';
}

export function getCurrentUtcMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const names = [
    'Styczeń',
    'Luty',
    'Marzec',
    'Kwiecień',
    'Maj',
    'Czerwiec',
    'Lipiec',
    'Sierpień',
    'Wrzesień',
    'Październik',
    'Listopad',
    'Grudzień',
  ];
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12 && y) {
    return `${names[idx]} ${y}`;
  }
  return monthKey;
}

const DEFAULT_SEED_ENTRIES: LeaderboardEntry[] = [
  { nick: 'MarysiaSNB', score: 24850, maxCombo: 6400, distance: 1640, createdAt: '2027-01-01T10:00:00Z' },
  { nick: 'KarolSki', score: 19400, maxCombo: 4850, distance: 1380, createdAt: '2027-01-01T11:15:00Z' },
  { nick: 'SielanaPro', score: 15920, maxCombo: 3900, distance: 1120, createdAt: '2027-01-01T12:30:00Z' },
  { nick: 'BialyPuch', score: 12600, maxCombo: 2950, distance: 940, createdAt: '2027-01-01T13:45:00Z' },
  { nick: 'SielanaTeam', score: 9850, maxCombo: 2300, distance: 785, createdAt: '2027-01-01T14:20:00Z' },
  { nick: 'MalyRider', score: 7420, maxCombo: 1850, distance: 640, createdAt: '2027-01-01T15:10:00Z' },
];

export class LeaderboardService {
  public getSavedNick(): string {
    try {
      return localStorage.getItem(NICK_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  }

  public saveNick(nick: string): void {
    try {
      localStorage.setItem(NICK_STORAGE_KEY, nick.trim());
    } catch {
      // ignore
    }
  }

  public sanitizeNick(raw: string): string {
    return raw
      .trim()
      .replace(/[^a-zA-Z0-9 _-]/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 16);
  }

  public async fetchMonthlyLeaderboard(month = getCurrentUtcMonth()): Promise<LeaderboardResponse> {
    // Option A: Optional Supabase backend (works straight from static GitHub Pages!)
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      try {
        const res = await this.fetchSupabase(month);
        return { month, entries: res, source: 'remote' };
      } catch {
        // fall through to API / local
      }
    }

    // Option B: Cloudflare Pages Function (/api/leaderboard or custom VITE_LEADERBOARD_API_URL)
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${getApiBaseUrl()}?month=${encodeURIComponent(month)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { month?: string; entries?: LeaderboardEntry[] };
      if (!Array.isArray(data.entries)) {
        throw new Error('Invalid leaderboard payload');
      }
      return {
        month: data.month || month,
        entries: data.entries,
        source: 'remote',
      };
    } catch {
      return {
        month,
        entries: this.readLocalEntries(month),
        source: 'local',
      };
    }
  }

  public async submitScore(payload: {
    nick: string;
    score: number;
    maxCombo: number;
    distance: number;
  }): Promise<LeaderboardResponse> {
    const cleanNick = this.sanitizeNick(payload.nick);
    if (cleanNick.length < 2) {
      throw new Error('Nick musi mieć od 2 do 16 znaków (litery, cyfry, spacja, -, _).');
    }
    this.saveNick(cleanNick);

    const body = {
      nick: cleanNick,
      score: Math.max(0, Math.round(payload.score)),
      maxCombo: Math.max(0, Math.round(payload.maxCombo)),
      distance: Math.max(0, Math.round(payload.distance)),
    };

    const month = getCurrentUtcMonth();

    // Option A: Supabase direct insert + read Top 20
    if (SUPABASE_URL && SUPABASE_ANON_KEY) {
      try {
        const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/leaderboard`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            Prefer: 'return=representation',
          },
          body: JSON.stringify({
            month,
            nick: body.nick,
            score: body.score,
            max_combo: body.maxCombo,
            distance: body.distance,
          }),
        });
        if (!insertRes.ok) throw new Error(`Supabase HTTP ${insertRes.status}`);
        const inserted = (await insertRes.json()) as Array<{ id?: string | number }>;
        const insertedId = inserted[0]?.id !== undefined ? String(inserted[0].id) : undefined;
        const top20 = await this.fetchSupabase(month);
        const rankIdx = insertedId ? top20.findIndex((e) => e.id === insertedId) : -1;
        return {
          month,
          entries: top20,
          source: 'remote',
          rank: rankIdx >= 0 ? rankIdx + 1 : null,
        };
      } catch {
        // fall through
      }
    }

    // Option B: Cloudflare Pages Function (/api/leaderboard or custom VITE_LEADERBOARD_API_URL)
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(getApiBaseUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        if (res.status === 400 && errData.error) {
          throw new Error(errData.error);
        }
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as {
        month?: string;
        entries?: LeaderboardEntry[];
        rank?: number | null;
      };
      if (!Array.isArray(data.entries)) {
        throw new Error('Invalid response');
      }

      return {
        month: data.month || month,
        entries: data.entries,
        source: 'remote',
        rank: data.rank ?? null,
      };
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Nick')) {
        throw err;
      }

      const entries = this.readLocalEntries(month);
      const entryId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newEntry: LeaderboardEntry = {
        id: entryId,
        nick: body.nick,
        score: body.score,
        maxCombo: body.maxCombo,
        distance: body.distance,
        createdAt: new Date().toISOString(),
      };
      entries.push(newEntry);
      entries.sort((a, b) => b.score - a.score || b.distance - a.distance);
      const trimmed = entries.slice(0, 20);
      this.writeLocalEntries(month, trimmed);
      const rankIdx = trimmed.findIndex((e) => e.id === entryId);

      return {
        month,
        entries: trimmed,
        source: 'local',
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
      };
    }
  }

  private async fetchSupabase(month: string): Promise<LeaderboardEntry[]> {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 4000);
    const url = `${SUPABASE_URL}/rest/v1/leaderboard?month=eq.${encodeURIComponent(month)}&order=score.desc,distance.desc&limit=20`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    const rows = (await res.json()) as Array<{
      id?: string | number;
      nick: string;
      score: number;
      max_combo?: number;
      distance: number;
      created_at?: string;
    }>;
    return rows.map((r) => ({
      id: r.id !== undefined ? String(r.id) : undefined,
      nick: r.nick,
      score: r.score,
      maxCombo: r.max_combo ?? 0,
      distance: r.distance,
      createdAt: r.created_at ?? new Date().toISOString(),
    }));
  }

  private readLocalEntries(month: string): LeaderboardEntry[] {
    try {
      const raw = localStorage.getItem(LOCAL_BOARD_PREFIX + month);
      if (raw) {
        const parsed = JSON.parse(raw) as LeaderboardEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    const seeded = DEFAULT_SEED_ENTRIES.map((e) => ({ ...e }));
    this.writeLocalEntries(month, seeded);
    return seeded;
  }

  private writeLocalEntries(month: string, entries: LeaderboardEntry[]): void {
    try {
      localStorage.setItem(LOCAL_BOARD_PREFIX + month, JSON.stringify(entries));
    } catch {
      // ignore
    }
  }
}
