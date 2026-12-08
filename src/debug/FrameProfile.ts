/** The parts of a frame timed separately, in the order the main loop runs them. */
export const SECTIONS = ["sim", "feel", "world", "render", "fx", "ui"] as const;
export type Section = (typeof SECTIONS)[number];

export interface SectionStats {
  avg: number;
  p95: number;
  max: number;
}

export interface ProfileSummary {
  frames: number;
  /** CPU milliseconds per frame, per section and in total. */
  cpu: Record<Section | "total", SectionStats>;
}

/**
 * CPU time per section of each frame. `mark(s)` books the time since the previous mark to `s`.
 * The HUD reads the running averages; `record()` keeps every frame for a benchmark's percentiles.
 */
export class FrameProfile {
  private t = 0;
  private readonly frame = zero();
  private readonly sum = zero();
  private frames = 0;
  private recording: Record<Section | "total", number[]> | null = null;
  /** Averages over the last HUD period (ms per frame). */
  readonly average = zero();

  begin(): void {
    for (const s of SECTIONS) this.frame[s] = 0;
    this.t = performance.now();
  }

  mark(section: Section): void {
    const now = performance.now();
    this.frame[section] += now - this.t;
    this.t = now;
  }

  /** Close the frame; returns its total CPU time. */
  end(): number {
    let total = 0;
    for (const s of SECTIONS) {
      total += this.frame[s];
      this.sum[s] += this.frame[s];
      this.recording?.[s].push(this.frame[s]);
    }
    this.recording?.total.push(total);
    this.frames++;
    return total;
  }

  /** Fold the running sums into `average` (the HUD calls this twice a second). */
  roll(): void {
    if (this.frames === 0) return;
    for (const s of SECTIONS) {
      this.average[s] = this.sum[s] / this.frames;
      this.sum[s] = 0;
    }
    this.frames = 0;
  }

  record(): void {
    const frames = { total: [] as number[] } as Record<Section | "total", number[]>;
    for (const s of SECTIONS) frames[s] = [];
    this.recording = frames;
  }

  stop(): ProfileSummary | null {
    const rec = this.recording;
    this.recording = null;
    if (!rec) return null;
    const cpu = {} as Record<Section | "total", SectionStats>;
    for (const key of [...SECTIONS, "total"] as const) cpu[key] = stats(rec[key]);
    return { frames: rec.total.length, cpu };
  }
}

function zero(): Record<Section, number> {
  return Object.fromEntries(SECTIONS.map((s) => [s, 0])) as Record<Section, number>;
}

const round = (v: number) => Math.round(v * 1000) / 1000;

function stats(values: number[]): SectionStats {
  if (values.length === 0) return { avg: 0, p95: 0, max: 0 };
  const sorted = values.toSorted((a, b) => a - b);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    avg: round(avg),
    p95: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]),
    max: round(sorted[sorted.length - 1]),
  };
}
