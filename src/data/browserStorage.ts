/**
 * Small JSON wrapper over localStorage for per-browser conveniences (drafts, quizzes in
 * progress). Storage can be unavailable or full (private mode, blocked site data): every
 * call fails silently and reads return null, so the app keeps working without it.
 */
const PREFIX = 'opos-it:';

export const browserStorage = {
  get<T = unknown>(key: string): T | null {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* unavailable or full: the convenience is simply lost */
    }
  },
  /** Whether a key written by a library (without the app prefix) exists. */
  hasForeign(key: string): boolean {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignore */
    }
  },
};
