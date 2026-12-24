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
    const { picks, seed, hero, stage, endless, rank, towerAt, banner, onFoot, generals, rifts, gear, rival } =
      job;
    const result = run.play(
      picks,
      seed,
      hero,
      stage,
      endless,
      rank,
      towerAt,
      banner,
      onFoot,
      generals,
      rifts,
      gear,
      rival,
    );
    parentPort.postMessage({ id, result });
  } catch (error) {
    parentPort.postMessage({
      id,
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
  }
});
parentPort.postMessage({ ready: true });
