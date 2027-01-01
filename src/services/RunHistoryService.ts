import type { Discipline, GameMode, RunHistoryEntry } from '../types';

const HISTORY_STORAGE_KEY = 'sielana_snow_run_history_v1';
const MAX_HISTORY_ITEMS = 25;

export interface RunHistorySummary {
  bestRun: RunHistoryEntry | null;
  runs: RunHistoryEntry[];
  isNewRecord: boolean;
  latestId: string | null;
}

export class RunHistoryService {
  public getHistory(): RunHistorySummary {
    const runs = this.readRuns();
    return {
      bestRun: this.findBestRun(runs),
      runs,
      isNewRecord: false,
      latestId: null,
    };
  }

  public recordRun(payload: {
    score: number;
    distance: number;
    bestCombo: number;
    instructorName: string;
    discipline: Discipline;
    mode: GameMode;
    studentLevel: number;
  }): RunHistorySummary {
    const existing = this.readRuns();
    const prevBest = this.findBestRun(existing)?.score ?? 0;

    const cleanScore = Math.max(0, Math.round(payload.score));
    const id = `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const entry: RunHistoryEntry = {
      id,
      score: cleanScore,
      distance: Math.max(0, Math.round(payload.distance)),
      bestCombo: Math.max(0, Math.round(payload.bestCombo)),
      instructorName: payload.instructorName,
      discipline: payload.discipline,
      mode: payload.mode,
      studentLevel: payload.studentLevel,
      createdAt: new Date().toISOString(),
    };

    const updated = [entry, ...existing].slice(0, MAX_HISTORY_ITEMS);
    this.writeRuns(updated);

    return {
      bestRun: this.findBestRun(updated),
      runs: updated,
      isNewRecord: cleanScore > 0 && cleanScore > prevBest,
      latestId: id,
    };
  }

  public clearHistory(): RunHistorySummary {
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
    return {
      bestRun: null,
      runs: [],
      isNewRecord: false,
      latestId: null,
    };
  }

  private findBestRun(runs: RunHistoryEntry[]): RunHistoryEntry | null {
    if (runs.length === 0) return null;
    return runs.reduce((best, cur) =>
      cur.score > best.score || (cur.score === best.score && cur.distance > best.distance) ? cur : best
    );
  }

  private readRuns(): RunHistoryEntry[] {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as RunHistoryEntry[];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (r) => typeof r === 'object' && r !== null && typeof r.score === 'number' && typeof r.distance === 'number'
      );
    } catch {
      return [];
    }
  }

  private writeRuns(runs: RunHistoryEntry[]): void {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(runs));
    } catch {
      // ignore
    }
  }
}
