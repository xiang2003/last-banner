/**
 * Plays balance-sim games on worker threads, one game per thread at a time, so a sim uses every
 * core instead of one. Each worker loads ./run.ts through Vite's module runner (./worker.mjs); a game
 * is deterministic for its job, so the result does not depend on which thread played it.
 *
 * Identical jobs are played once: several tests ask for the same games (the abyss test's graveyard
 * army runs are the army test's, the lizard test's swamp veterans are the swamp test's, …).
 *
 * SIM_WORKERS=n sets the thread count (default: one per core but one); SIM_WORKERS=0 plays in this
 * thread, which is what SIM_TRACE output reads best with.
 */
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import type { ArenaCard } from "../arena/Arena";
import type { ThroneCard } from "../throne/Throne";
import type { Cunning } from "../throne/throneBot";
import type { WornGear } from "../../content/gear";
import type { Rival } from "../../content/rivals";
import type { Steed } from "../../content/stable";
import type { HeroId } from "../../content/heroes";
import type { SchoolId } from "../../content/schools";
import type { FallenBanner } from "../../content/legacy";
import type { StopKind } from "../../content/march";
import type { StageId } from "../../content/stages";
import { playJob, type Picks, type RunResult } from "./run";

declare const process: { env: Record<string, string | undefined> };

export interface PlayJob {
  picks: Picks;
  seed: number;
  hero?: HeroId;
  stage?: StageId;
  endless?: boolean;
  /** Banner rank. */
  rank?: number;
  /** Enter 通天塔 at this time of the run, and climb. */
  towerAt?: number;
  /** 殘旗遺志: the banner of the army that fell there before. */
  banner?: FallenBanner;
  /** No giant kneels (坐騎). */
  onFoot?: boolean;
  /** Beaten mini-bosses offer themselves, and the bot takes them (降將). */
  generals?: boolean;
  /** 異界裂縫 open, and the bot goes through. */
  rifts?: boolean;
  /** 裝備 the hero sets out with. */
  gear?: readonly WornGear[];
  /** 宿敵 who waits on the field. */
  rival?: Rival;
  /** 馴獸師: the giant that goes along. */
  steed?: Steed;
  /** 三十六計: none is played, or the bot sees through none of them, or through all (else through half). */
  ploys?: "none" | "fool" | "sage";
  /** 遠征 over these battlefields; the bot takes the first of these kinds a road leads to (else any road). */
  march?: { over: readonly StageId[]; likes?: readonly StopKind[] };
  /** 鏡中擂台, with these vows and against whoever holds the ring. */
  arena?: ArenaCard;
  /** 換你當魔王: the hero against somebody like this on the throne. */
  throne?: ThroneCard & { player: Cunning };
  /** 流派: the hero goes another way. */
  school?: SchoolId;
}

interface Pending {
  id: number;
  job: PlayJob;
  resolve: (r: RunResult) => void;
  reject: (e: Error) => void;
}

interface Thread {
  worker: Worker;
  ready: Promise<void>;
  busy: Pending | null;
}

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

export class SimPool {
  private readonly threads: Thread[] = [];
  private readonly queue: Pending[] = [];
  private readonly played = new Map<string, Promise<RunResult>>();
  private nextId = 1;

  constructor(readonly size = defaultSize()) {}

  /** Play `jobs` (in parallel when there are threads) and give their results in the same order. */
  playAll(jobs: readonly PlayJob[]): Promise<RunResult[]> {
    return Promise.all(jobs.map((job) => this.play(job)));
  }

  play(job: PlayJob): Promise<RunResult> {
    const key = JSON.stringify([
      job.picks,
      job.seed,
      job.hero ?? null,
      job.stage ?? null,
      !!job.endless,
      job.rank ?? 0,
      job.towerAt ?? null,
      job.banner ?? null,
      !!job.onFoot,
      !!job.generals,
      !!job.rifts,
      job.gear ?? [],
      job.rival ?? null,
      job.steed ?? null,
      job.ploys ?? null,
      job.march ?? null,
      job.arena ?? null,
      job.throne ?? null,
      job.school ?? null,
    ]);
    let result = this.played.get(key);
    if (!result) {
      result =
        this.size === 0
          ? Promise.resolve().then(() => playJob(job))
          : new Promise<RunResult>((resolve, reject) => {
              this.queue.push({ id: this.nextId++, job, resolve, reject });
              this.pump();
            });
      this.played.set(key, result);
    }
    return result;
  }

  /** Stop the threads (the results already played stay available). */
  async close(): Promise<void> {
    const threads = this.threads.splice(0);
    await Promise.all(threads.map((t) => t.worker.terminate()));
  }

  private pump(): void {
    while (this.threads.length < this.size && this.threads.length < this.queue.length + this.busyCount()) {
      this.threads.push(this.spawn());
    }
    for (const t of this.threads) {
      if (t.busy || this.queue.length === 0) continue;
      const next = this.queue.shift()!;
      t.busy = next;
      void t.ready.then(() => t.worker.postMessage({ id: next.id, job: next.job }));
    }
  }

  private busyCount(): number {
    let n = 0;
    for (const t of this.threads) if (t.busy) n++;
    return n;
  }

  private spawn(): Thread {
    const worker = new Worker(new URL("./worker.mjs", import.meta.url), {
      workerData: {
        root: ROOT,
        configFile: `${ROOT}vite.config.ts`,
        entry: fileURLToPath(new URL("./run.ts", import.meta.url)),
      },
    });
    let markReady!: () => void;
    const thread: Thread = { worker, ready: new Promise((r) => (markReady = r)), busy: null };
    worker.on("message", (msg: { ready?: true; id?: number; result?: RunResult; error?: string }) => {
      if (msg.ready) {
        markReady();
        return;
      }
      const done = thread.busy;
      thread.busy = null;
      if (done && done.id === msg.id) {
        if (msg.error !== undefined) done.reject(new Error(msg.error));
        else done.resolve(msg.result!);
      }
      this.pump();
    });
    worker.on("error", (error) => {
      thread.busy?.reject(error);
      thread.busy = null;
      this.threads.splice(this.threads.indexOf(thread), 1);
      // The queue would otherwise wait forever on a thread that is gone.
      for (const p of this.queue.splice(0)) p.reject(error);
    });
    worker.unref();
    return thread;
  }
}

function defaultSize(): number {
  const env = process.env.SIM_WORKERS;
  if (env !== undefined) return Math.max(0, Number(env));
  return Math.max(1, availableParallelism() - 1);
}
