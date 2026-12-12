import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fleetGit } from "./checkpoints.js";
import { FleetError } from "./types.js";

/**
 * The review loop for a task's worktree: comments on lines of the diff go
 * back to the agent as one follow-up turn; a finished task is committed on
 * its own branch, pushed, and opened as a pull request whose checks the card
 * then shows; files can be listed, read and searched.
 *
 * Commits, pushes and pull requests use the person's own Git identity,
 * credentials and `gh` sign-in, because they leave the machine under their
 * name. Git hooks stay off unless the person turns them on for the push.
 */
export interface CommentInput {
  path: string;
  line: number;
  body: string;
}
export const MAX_COMMENTS = 50,
  MAX_COMMENT = 2000,
  MAX_FILE_VIEW = 256 * 1024,
  MAX_LISTING = 500,
  MAX_MATCHES = 200;

function relative(root: string, value: unknown): string {
  if (typeof value !== "string" || value.length > 1024 || value.includes("\0"))
    throw new FleetError(400, "invalid_path");
  const parts = path.posix
    .normalize(value.replace(/^\/+/, ""))
    .split("/")
    .filter((p) => p && p !== ".");
  if (parts.includes("..") || parts[0] === ".git") throw new FleetError(400, "invalid_path");
  const full = path.join(root, ...parts);
  if (full !== root && !full.startsWith(root + path.sep)) throw new FleetError(400, "invalid_path");
  return parts.join("/");
}

export function validComments(value: unknown, root: string): CommentInput[] {
  if (!Array.isArray(value) || value.length > MAX_COMMENTS)
    throw new FleetError(400, "invalid_comments");
  return value.map((c) => {
    if (!c || typeof c !== "object") throw new FleetError(400, "invalid_comments");
    const { path: p, line, body } = c as Record<string, unknown>;
    if (!Number.isInteger(line) || (line as number) < 0 || (line as number) > 10_000_000)
      throw new FleetError(400, "invalid_comments");
    if (typeof body !== "string" || !body.trim() || body.length > MAX_COMMENT)
      throw new FleetError(400, "invalid_comments");
    return { path: relative(root, p), line: line as number, body: body.trim() };
  });
}

/** One follow-up turn that carries every comment still open, anchored to file and line. */
export function composeReviewMessage(comments: CommentInput[], note?: string): string {
  const lines = comments.map(
    (c) => `- ${c.path}${c.line ? ":" + c.line : ""} — ${c.body.replace(/\s*\n\s*/g, " ")}`,
  );
  return [
    "Review comments on your changes. Address each one, then say briefly what you changed for each:",
    "",
    ...lines,
    ...(note?.trim() ? ["", note.trim()] : []),
  ].join("\n");
}

/** Git with the person's own configuration (identity, credentials), hooks off by default. */
function userGit(cwd: string, args: string[], opts: { hooks?: boolean; timeout?: number } = {}) {
  return execFileSync("git", [...(opts.hooks ? [] : ["-c", "core.hooksPath=/dev/null"]), ...args], {
    cwd,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" },
    timeout: opts.timeout ?? 20_000,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  }).toString();
}
function gh(cwd: string, args: string[], timeout = 60_000) {
  return execFileSync("gh", args, {
    cwd,
    env: { ...process.env, GH_PROMPT_DISABLED: "1", NO_COLOR: "1" },
    timeout,
    maxBuffer: 8 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  }).toString();
}

export interface PullRequestPlan {
  branch: string;
  base: string;
  remote: string;
  title: string;
  body: string;
  draft: boolean;
  /** Files with uncommitted changes that the commit will include. */
  files: string[];
  /** Commits on the branch that the remote does not have yet, after committing. */
  existing?: string;
}

/** What a push and pull request would do, without doing any of it. */
export function planPullRequest(
  root: string,
  branch: string,
  opts: { title: string; body: string; draft: boolean; base?: string },
): PullRequestPlan {
  const head = userGit(root, ["symbolic-ref", "--short", "HEAD"]).trim();
  if (head !== branch) throw new FleetError(409, "pr_branch_changed");
  const remotes = userGit(root, ["remote"]).split("\n").filter(Boolean);
  const remote = remotes.includes("origin") ? "origin" : remotes[0];
  if (!remote) throw new FleetError(409, "no_git_remote");
  let base = opts.base;
  if (!base) {
    try {
      base = userGit(root, ["symbolic-ref", "--short", `refs/remotes/${remote}/HEAD`])
        .trim()
        .replace(remote + "/", "");
    } catch {
      base = "main";
    }
  }
  const files = fleetGit(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"])
    .toString()
    .split("\0")
    .filter(Boolean)
    .map((e) => e.slice(3));
  let existing: string | undefined;
  try {
    existing = gh(root, ["pr", "view", branch, "--json", "url", "--jq", ".url"], 20_000).trim();
  } catch {
    existing = undefined;
  }
  return { ...opts, branch, base, remote, files, existing: existing || undefined };
}

/** Commit what the task changed, push the branch, and open (or reuse) its pull request. */
export function openPullRequest(
  root: string,
  plan: PullRequestPlan,
  opts: { hooks?: boolean } = {},
): { commit: string; url: string } {
  if (plan.files.length) {
    userGit(root, ["add", "--all"]);
    userGit(
      root,
      ["commit", ...(opts.hooks ? [] : ["--no-verify"]), "-m", plan.title, "-m", plan.body],
      { hooks: opts.hooks },
    );
  }
  const commit = userGit(root, ["rev-parse", "HEAD"]).trim();
  userGit(root, ["push", "--set-upstream", plan.remote, plan.branch], {
    hooks: opts.hooks,
    timeout: 120_000,
  });
  if (plan.existing) return { commit, url: plan.existing };
  const url = gh(root, [
    "pr",
    "create",
    "--head",
    plan.branch,
    "--base",
    plan.base,
    "--title",
    plan.title,
    "--body",
    plan.body,
    ...(plan.draft ? ["--draft"] : []),
  ])
    .trim()
    .split("\n")
    .at(-1)!;
  if (!/^https:\/\//.test(url)) throw new FleetError(502, "pr_create_failed");
  return { commit, url };
}

export interface PullRequestStatus {
  url: string;
  number: number;
  state: string;
  draft: boolean;
  review: string | null;
  merge: string | null;
  checks: { passing: number; failing: number; pending: number; failed: string[] };
}
interface RollupItem {
  name?: string;
  context?: string;
  conclusion?: string | null;
  status?: string | null;
  state?: string | null;
}
export function summarizeChecks(rollup: RollupItem[] | null | undefined) {
  const out = { passing: 0, failing: 0, pending: 0, failed: [] as string[] };
  for (const c of rollup ?? []) {
    const conclusion = (c.conclusion ?? "").toUpperCase(),
      state = (c.state ?? "").toUpperCase();
    if (
      ["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"].includes(
        conclusion,
      ) ||
      ["FAILURE", "ERROR"].includes(state)
    ) {
      out.failing++;
      out.failed.push(String(c.name ?? c.context ?? "check").slice(0, 80));
    } else if (["SUCCESS", "NEUTRAL", "SKIPPED"].includes(conclusion) || state === "SUCCESS")
      out.passing++;
    else out.pending++;
  }
  out.failed = out.failed.slice(0, 10);
  return out;
}
export function pullRequestStatus(root: string, url: string): PullRequestStatus {
  const data = JSON.parse(
    gh(
      root,
      [
        "pr",
        "view",
        url,
        "--json",
        "url,number,state,isDraft,reviewDecision,mergeStateStatus,statusCheckRollup",
      ],
      30_000,
    ),
  );
  return {
    url: String(data.url),
    number: Number(data.number),
    state: String(data.state),
    draft: !!data.isDraft,
    review: data.reviewDecision || null,
    merge: data.mergeStateStatus || null,
    checks: summarizeChecks(data.statusCheckRollup),
  };
}

export interface IssueSummary {
  number: number;
  title: string;
  url: string;
  labels: string[];
  body: string;
}
/** Open GitHub issues of the workspace's repository, through the person's gh sign-in. */
export function listIssues(root: string): IssueSummary[] {
  let raw: string;
  try {
    raw = gh(
      root,
      [
        "issue",
        "list",
        "--state",
        "open",
        "--limit",
        "30",
        "--json",
        "number,title,url,labels,body",
      ],
      30_000,
    );
  } catch (err) {
    const message = String((err as { stderr?: unknown }).stderr ?? "");
    throw new FleetError(
      502,
      /auth|login/i.test(message)
        ? "gh_not_signed_in"
        : /not a git|no git remotes|could not determine/i.test(message)
          ? "no_github_remote"
          : "issues_unavailable",
    );
  }
  return (JSON.parse(raw) as Record<string, unknown>[]).map((i) => ({
    number: Number(i.number),
    title: String(i.title ?? "").slice(0, 200),
    url: String(i.url ?? ""),
    labels: Array.isArray(i.labels)
      ? i.labels.map((l) => String((l as { name?: unknown }).name ?? "")).slice(0, 8)
      : [],
    body: String(i.body ?? "").slice(0, 4000),
  }));
}
/** The task an issue becomes: its title, link and text, for the agent to work from. */
export function issuePrompt(issue: IssueSummary) {
  return `Resolve GitHub issue #${issue.number}: ${issue.title}\n${issue.url}\n\n${issue.body}`.trim();
}

/** Ask GitHub to merge the pull request once its required checks pass, or stop asking. */
export function setAutoMerge(root: string, url: string, enabled: boolean) {
  gh(
    root,
    ["pr", "merge", url, ...(enabled ? ["--auto", "--squash"] : ["--disable-auto"])],
    60_000,
  );
}

/** One directory of the workspace: names and kinds, hidden entries left out. */
export function listFiles(root: string, dir: unknown) {
  const rel = relative(root, dir ?? "");
  const full = rel ? path.join(root, rel) : root;
  let entries: fs.Dirent[];
  try {
    if (!fs.lstatSync(full).isDirectory()) throw new FleetError(400, "not_a_directory");
    entries = fs.readdirSync(full, { withFileTypes: true });
  } catch (err) {
    if (err instanceof FleetError) throw err;
    throw new FleetError(404, "path_not_found");
  }
  return {
    path: rel,
    entries: entries
      .filter((e) => !e.name.startsWith(".") && e.name !== "node_modules")
      .slice(0, MAX_LISTING)
      .map((e) => ({ name: e.name, kind: e.isDirectory() ? "dir" : e.isFile() ? "file" : "other" }))
      .sort((a, b) =>
        a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "dir" ? -1 : 1,
      ),
  };
}

/** A text file's content, bounded; binary files and links are described, not sent. */
export function readFile(root: string, file: unknown) {
  const rel = relative(root, file);
  const full = path.join(root, rel);
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(full);
  } catch {
    throw new FleetError(404, "path_not_found");
  }
  if (!stat.isFile()) return { path: rel, kind: "other" as const, size: stat.size };
  if (stat.size > MAX_FILE_VIEW) return { path: rel, kind: "large" as const, size: stat.size };
  const data = fs.readFileSync(full);
  if (data.includes(0)) return { path: rel, kind: "binary" as const, size: stat.size };
  return { path: rel, kind: "text" as const, size: stat.size, content: data.toString("utf8") };
}

/** Replace a text file's content. The caller has already checked who may and when. */
export function writeFile(root: string, file: unknown, content: unknown) {
  const rel = relative(root, file);
  if (rel.split("/").some((p) => p.startsWith("."))) throw new FleetError(400, "invalid_path");
  if (
    typeof content !== "string" ||
    Buffer.byteLength(content) > MAX_FILE_VIEW ||
    content.includes("\0")
  )
    throw new FleetError(400, "invalid_content");
  const full = path.join(root, rel);
  // Every existing component must be a real directory or file, not a link out of the worktree.
  let part = root;
  for (const piece of rel.split("/")) {
    part = path.join(part, piece);
    try {
      if (fs.lstatSync(part).isSymbolicLink()) throw new FleetError(400, "invalid_path");
    } catch (err) {
      if (err instanceof FleetError) throw err;
    }
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  return { path: rel, size: Buffer.byteLength(content) };
}

/** Lines that contain the text, from tracked and untracked files, ignored ones excluded. */
export function searchFiles(root: string, query: unknown) {
  if (typeof query !== "string" || !query.trim() || query.length > 200 || query.includes("\0"))
    throw new FleetError(400, "invalid_query");
  let out = "";
  try {
    out = fleetGit(
      root,
      ["grep", "-n", "-I", "-F", "--untracked", "--max-count=20", "-e", query],
      undefined,
      {},
      8 * 1024 * 1024,
    ).toString();
  } catch (err) {
    // Exit 1: no matches.
    if ((err as { status?: number }).status !== 1) throw new FleetError(500, "search_failed");
  }
  const matches = out
    .split("\n")
    .filter(Boolean)
    .slice(0, MAX_MATCHES)
    .map((line) => {
      const m = /^(.*?):(\d+):(.*)$/.exec(line);
      return m ? { path: m[1]!, line: Number(m[2]), text: m[3]!.slice(0, 300) } : null;
    })
    .filter((m): m is { path: string; line: number; text: string } => !!m);
  return { query, matches, truncated: out.split("\n").filter(Boolean).length > MAX_MATCHES };
}
