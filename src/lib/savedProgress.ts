// Progress on the site's forms (the Mariposa intake, the ICP finder), kept in
// localStorage so closing the tab loses nothing. A save is dropped once it
// has gone 5 days without being touched; opening the form counts as a touch,
// since it saves again. The privacy notice states the 5 days: change it there
// too.

const KEEP_FOR = 5 * 24 * 60 * 60 * 1000;

type Stamped = { savedAt?: number };

export const loadProgress = <T>(key: string): Partial<T> | null => {
  try {
    const raw = localStorage.getItem(key);
    // These forms used to keep progress in sessionStorage: carry over a save
    // from a tab that was open across the change.
    if (raw === null) {
      const old = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (old) return JSON.parse(old) as Partial<T>;
      return null;
    }
    const saved = JSON.parse(raw) as Partial<T> & Stamped;
    if (!(Date.now() - (saved.savedAt ?? 0) < KEEP_FOR)) {
      localStorage.removeItem(key);
      return null;
    }
    return saved;
  } catch {
    return null;
  }
};

export const saveProgress = <T extends object>(key: string, progress: T) => {
  try {
    localStorage.setItem(key, JSON.stringify({ ...progress, savedAt: Date.now() }));
  } catch {}
};
