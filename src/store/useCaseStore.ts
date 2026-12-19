import { create } from 'zustand';
import type { CaseState } from './types';

const CASE_KEY = (id: string) => `rj.case.${id}`;
const INDEX_KEY = 'rj.cases';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readIndex(): string[] {
  const raw = safeGet(INDEX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

export function readCase(id: string): CaseState | null {
  const raw = safeGet(CASE_KEY(id));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CaseState;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.intake) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeCase(c: CaseState): boolean {
  try {
    window.localStorage.setItem(CASE_KEY(c.id), JSON.stringify(c));
    const idx = readIndex();
    if (!idx.includes(c.id)) {
      idx.unshift(c.id);
      window.localStorage.setItem(INDEX_KEY, JSON.stringify(idx.slice(0, 20)));
    }
    return true;
  } catch {
    return false;
  }
}

export function listCaseIds(): string[] {
  return readIndex();
}

export function deleteCase(id: string): void {
  try {
    window.localStorage.removeItem(CASE_KEY(id));
    const idx = readIndex().filter((x) => x !== id);
    window.localStorage.setItem(INDEX_KEY, JSON.stringify(idx));
  } catch {
    // storage unavailable — nothing to delete
  }
}

export function newCaseId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase();
    }
  } catch {
    // fall through
  }
  return Math.random().toString(36).slice(2, 10).padEnd(8, '0');
}

interface CaseStore {
  current: CaseState | null;
  storageOk: boolean;
  load: (id: string) => CaseState | null;
  create: (c: CaseState) => boolean;
  update: (patch: Partial<CaseState> | ((c: CaseState) => Partial<CaseState>)) => void;
  clear: () => void;
}

export const useCaseStore = create<CaseStore>((set, get) => ({
  current: null,
  storageOk: true,
  load: (id) => {
    const c = readCase(id);
    set({ current: c });
    return c;
  },
  create: (c) => {
    const ok = writeCase(c);
    set({ current: c, storageOk: ok ? get().storageOk : false });
    return ok;
  },
  update: (patch) => {
    const cur = get().current;
    if (!cur) return;
    const partial = typeof patch === 'function' ? patch(cur) : patch;
    const next: CaseState = { ...cur, ...partial, updatedAt: new Date().toISOString() };
    const ok = writeCase(next);
    set({ current: next, storageOk: ok ? get().storageOk : false });
  },
  clear: () => set({ current: null }),
}));
