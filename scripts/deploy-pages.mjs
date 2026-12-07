// Builds the game with the real RTS Units models and publishes dist/ to the gh-pages branch of
// the origin remote, which GitHub Pages serves.
//
// Why from this machine and not GitHub Actions: the pack's licence forbids redistributing the
// model files, so they are not in Git and a CI build would only have placeholder units. Shipping
// them inside the built game is allowed (docs/ASSETS.md), so the build is made here and pushed.
//
// gh-pages is replaced by a single fresh commit on every deploy, so old builds (and old copies of
// the models) do not pile up in the repository's history.
//
//   npm run deploy:pages              build and push
//   npm run deploy:pages -- --dry-run build and commit in a temp folder, but do not push
//   npm run deploy:pages -- --allow-dirty  deploy even with uncommitted changes

import { execFileSync, execSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { githubRepo, pagesBase, pagesUrl } from "./lib/deploy-pages.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" }).trim();

function fail(message) {
  console.error(`deploy-pages: ${message}`);
  process.exit(1);
}

if (!existsSync(join(root, "vendor/rts-units/manifest.json"))) {
  fail("vendor/rts-units not found; the deployed game would only have placeholder units.");
}
const dirty = git(root, "status", "--porcelain") !== "";
if (dirty && !args.has("--allow-dirty")) {
  fail("uncommitted changes; commit first so the deploy matches a commit (or pass --allow-dirty).");
}

const remote = git(root, "remote", "get-url", "origin");
const repo = githubRepo(remote);
if (!repo) fail(`origin is not a GitHub repository: ${remote}`);
const base = pagesBase(repo);
const head = git(root, "rev-parse", "--short", "HEAD") + (dirty ? "+dirty" : "");
const branch = git(root, "rev-parse", "--abbrev-ref", "HEAD");

console.info(`deploy-pages: building ${branch}@${head} with base ${base}`);
execSync("npm run build", { cwd: root, stdio: "inherit", env: { ...process.env, BASE_PATH: base } });

const dist = join(root, "dist");
const models = existsSync(join(dist, "units"))
  ? readdirSync(join(dist, "units")).filter((f) => f.endsWith(".glb"))
  : [];
if (models.length === 0) fail("dist/units has no models; refusing to deploy placeholders.");
// Pages runs Jekyll by default, which drops files and folders starting with "_".
writeFileSync(join(dist, ".nojekyll"), "");

const work = mkdtempSync(join(tmpdir(), "last-banner-pages-"));
try {
  cpSync(dist, work, { recursive: true });
  git(work, "init", "--quiet", "--initial-branch=gh-pages");
  // Publish the files byte for byte, whatever the local line-ending settings.
  git(work, "config", "core.autocrlf", "false");
  git(work, "add", "--all");
  git(work, "commit", "--quiet", "--message", `deploy: ${branch}@${head}`);
  if (dryRun) {
    console.info(`deploy-pages: dry run, built ${models.length} models; not pushing.`);
  } else {
    git(work, "push", "--force", "--quiet", remote, "gh-pages");
    console.info(`deploy-pages: pushed ${branch}@${head} to gh-pages.`);
    console.info(`deploy-pages: ${pagesUrl(repo)} (Pages takes a minute or two to update)`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
