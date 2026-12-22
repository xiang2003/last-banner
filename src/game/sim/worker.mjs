// A balance-sim worker thread (see ./pool.ts): loads ./run.ts through Vite's module runner (the
// game is TypeScript with Vite's resolution), then plays each game it is sent and posts the result.
import { parentPort, workerData } from "node:worker_threads";
import { loadConfigFromFile, runnerImport } from "vite";

const { root, configFile, entry } = workerData;
const loaded = await loadConfigFromFile({ command: "serve", mode: "sim" }, configFile, root, "error");
const { module: run } = await runnerImport(entry, {
  root,
  logLevel: "error",
  resolve: loaded?.config.resolve,
  define: loaded?.config.define,
});

parentPort.on("message", ({ id, job }) => {
  try {
    const result = run.play(job.picks, job.seed, job.hero, job.stage, job.endless, job.rank, job.towerAt);
    parentPort.postMessage({ id, result });
  } catch (error) {
    parentPort.postMessage({
      id,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
  }
});
parentPort.postMessage({ ready: true });
