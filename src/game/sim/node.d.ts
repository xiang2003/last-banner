// The few Node APIs the sim's thread pool uses. The project has no @types/node: everything else runs
// in the browser.
declare module "node:fs" {
  export function writeFileSync(file: string, text: string): void;
}
declare module "node:os" {
  export function availableParallelism(): number;
}
declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
declare module "node:worker_threads" {
  export class Worker {
    constructor(url: URL, options?: { workerData?: unknown });
    postMessage(value: unknown): void;
    on(event: "message", listener: (value: never) => void): this;
    on(event: "error", listener: (error: Error) => void): this;
    terminate(): Promise<number>;
    unref(): void;
  }
}
