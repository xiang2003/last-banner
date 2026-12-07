/**
 * The GitHub repository ("owner", "repo") behind a remote URL, or null if it is not GitHub.
 * Accepts https (with or without .git) and ssh forms.
 */
export function githubRepo(remoteUrl) {
  const m = /github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(remoteUrl.trim());
  return m ? { owner: m[1], repo: m[2] } : null;
}

/**
 * The path a GitHub Pages site is served under: "/" for a user site (<owner>.github.io),
 * "/<repo>/" for a project site.
 */
export function pagesBase({ owner, repo }) {
  return repo.toLowerCase() === `${owner.toLowerCase()}.github.io` ? "/" : `/${repo}/`;
}

/** The public URL of the Pages site. */
export function pagesUrl({ owner, repo }) {
  return `https://${owner.toLowerCase()}.github.io${pagesBase({ owner, repo })}`;
}
