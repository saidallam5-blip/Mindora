export function hashStringToUint32(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SeededRNG {
  private state: number;

  constructor(seed: string | number) {
    this.state = typeof seed === 'number' ? seed >>> 0 : hashStringToUint32(seed);
    if (this.state === 0) this.state = 0x6d2b79f5;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)]!;
  }

  shuffle<T>(arr: readonly T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  }
}

export function getTodayUtcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function createDailySeed(dateStr = getTodayUtcDateString()): string {
  return `cortexa-daily-${dateStr}`;
}

export function createRandomSeed(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

// Repetition prevention memory across recent challenges
const recentFingerprints: string[] = [];
const MAX_RECENT_FINGERPRINTS = 250;

export function hasSeenFingerprint(fp: string): boolean {
  return recentFingerprints.includes(fp);
}

export function registerFingerprint(fp: string): void {
  if (!recentFingerprints.includes(fp)) {
    recentFingerprints.push(fp);
    if (recentFingerprints.length > MAX_RECENT_FINGERPRINTS) {
      recentFingerprints.shift();
    }
  }
}
