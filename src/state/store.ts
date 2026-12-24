/** localStorage that never throws: private windows and blocked storage fall back to memory. */
const memory = new Map<string, string>();
const PREFIX = 'couchette:';

const raw = (area: 'localStorage' | 'sessionStorage'): Storage | null => {
  try {
    return window[area];
  } catch {
    return null;
  }
};

export function load(key: string): string | null {
  try {
    return raw('localStorage')?.getItem(PREFIX + key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

export function save(key: string, value: string): void {
  memory.set(key, value);
  try {
    raw('localStorage')?.setItem(PREFIX + key, value);
  } catch {
    // quota or policy: the value still lives in memory for this page
  }
}

/** The same for one tab only; it is forgotten when the tab is closed. */
export function tab(key: string, value?: string): string | null {
  try {
    if (value !== undefined) raw('sessionStorage')?.setItem(PREFIX + key, value);
    return raw('sessionStorage')?.getItem(PREFIX + key) ?? null;
  } catch {
    return null;
  }
}

export function once(key: string): boolean {
  try {
    const s = raw('sessionStorage');
    if (!s) return true;
    const first = s.getItem(PREFIX + key) === null;
    s.setItem(PREFIX + key, '1');
    return first;
  } catch {
    return true;
  }
}
