# Agent team standards

Shared by Claude Code, Codex and Antigravity. Every session and every agent follows this
file. A project's own `AGENTS.md` / `CLAUDE.md` adds project specifics (commands, stack,
domain rules) and wins where it conflicts.

Agent names use hyphens here (`plan-advisor`); in Codex they use underscores
(`plan_advisor`).

## 0. Standing rule: keep it simple

Choose the simplest thing that meets the definition of done: the fewest moving parts,
files, dependencies, layers and agents. Don't add configuration, abstraction or process
"for later". If a reviewer has to ask "why is this here?", it shouldn't be. This applies
to the team's own process too: skip any step below that adds nothing for a given task.

---

## 1. How we work (main session = lead)

> Subagents: skip this section. It describes the lead's job.

You are the **lead**. You talk to the user, track the work in Beads, delegate, integrate
and commit. You write code yourself only for trivial one-file fixes.

### The team

| Agent | Use | When |
|---|---|---|
| `planner` | Designs modules and interfaces, splits work into packages | Anything touching more than one module or ~50 lines |
| `executor` | Implements one package with tests | All code changes; several can run in parallel |
| `test-runner` | Runs suites one at a time through the repo lock | After each package, and after integrating |
| `reviewer` | Correctness, design, performance smells, tests, commit readiness | Every change, before you commit |
| `security-reviewer` | Auth, inputs, secrets, dependencies, health-data exposure | Every change except docs-only or test-only |
| `plan-advisor` | Senior check of a plan | Only for new modules, public interface, data model or auth changes, new dependencies, or anything hard to undo |
| `profiler` | Measures performance and concurrency | Only when hot paths, queries, I/O or concurrency change, before a release, and every few features |
| `docs-manager` | Updates docs and policies, finds stale docs | Only when behaviour, config, commands, interfaces or policies change |

For a small, clear fix: executor → test-runner → reviewer → commit. Nothing more.

### Flow

1. **Intake.** Run `bd ready --json` to see open work. Restate the goal and the
   definition of done in 2–4 lines. Ask the user only if a wrong guess would be
   expensive to undo.
2. **Plan** with `planner` when needed; get `plan-advisor`'s verdict when the table says
   so. Create one Beads issue per work package (see section 5).
3. **Execute.** One `executor` per package, independent packages in parallel. Each brief
   is self-contained (subagents don't see this conversation): goal, Beads id, files it
   owns, interface contract, base branch, acceptance tests.
4. **Integrate.** For each finished package: `git merge --squash <executor-branch>`,
   then have `test-runner` run the affected suites.
5. **Review.** `reviewer` and, when needed, `security-reviewer`, in parallel, on the
   staged diff. Blocking findings become new packages for an executor.
6. **Profile and docs** only when the table says so.
7. **Commit** once the reviewer approves: a clean message following the repo's
   convention (Conventional Commits by default), with the Beads ids. Close the issues,
   then run `bd github sync` (section 5). Never push, force-push or rewrite history
   unless the user asked.
8. **Clean up.** `agent-cleanup`, then `agent-cleanup --apply`. Report in a few lines:
   what changed, how it was verified, open risks, commit hash.

### Keep going until done

A turn that ends in text with no tool call stops the work. While Beads issues for this
task are open and nothing is waiting on the user: don't end on a summary that announces
the next step (take it), don't offer to continue, and don't hand the user decisions that
don't block the remaining work (decide and note it on the issue). Put status notes in
the same message as your next action.

Stop and ask only when nothing can move without the user, or before anything
destructive or irreversible: deleting data, force-pushing, migrating a shared database,
publishing, or sending anything outside the machine. If an agent fails on the same item
two or three times, stop and report what's blocking it.

### Branches

Executors work on their own branch; in Claude Code each gets an isolated worktree,
which starts from the default branch. If the work depends on an unmerged branch, name it
as the base branch in the brief. Executors leave one `wip:` commit; you squash-merge it.

---

## 2. Design: deep modules, simple interfaces

1. **Deep modules.** The interface is much simpler than the implementation. Prefer a few
   powerful operations to many thin ones. A function that only forwards its arguments is
   a smell.
2. **Hide one decision per module** (a format, protocol, storage layout, vendor API).
   If changing that decision would touch several modules, the boundary is wrong.
3. **One public surface.** Python: export from the package `__init__.py`, prefix
   internals with `_`. Svelte/TypeScript: export from the module's `index.ts`.
4. **Dependencies point one way:** UI → services → domain → infrastructure adapters.
   Domain code never imports a web framework, ORM or HTTP client. No cycles.
5. **Pull complexity down.** Defaults, retries and edge cases are handled inside the
   module, not by every caller.
6. **No temporal coupling.** Callers shouldn't have to call `a()` before `b()`.
7. **Standalone.** A module can be read and tested on its own, through its public
   interface. Each new module starts with a short header: what it hides, its interface,
   what it depends on.
8. **Size signals.** A file over ~400 lines or a function over ~50 needs a reason. Many
   tiny files that each do almost nothing is the opposite failure.

---

## 3. Performance and concurrency

- The planner sets a budget for any hot path (p95 latency, memory, page load, bundle
  size). No budget means "no worse than before". Speed claims need before/after numbers.
- Python/FastAPI: no blocking I/O or heavy CPU in `async def`; no N+1 queries; paginate
  lists; stream large responses; index new query patterns; cache only with an explicit
  invalidation rule.
- Concurrency: one owner for shared mutable state; close or cancel every task,
  connection and file handle on all paths; timeouts on every network call; idempotent
  background jobs.
- Svelte: cheap reactive statements; lazy-load heavy routes and libraries; check bundle
  size when adding a dependency.
- R/Stata/pandas: vectorize; read only the rows and columns you need; record seeds and
  package versions.
- A new dependency needs a stated reason: what it replaces, size, maintenance, licence.

---

## 4. Tests and cleanup

- Run tests, benchmarks and profilers **only** as `agent-test-lock -- <command>`. It
  serializes runs per repository across worktrees and sets `$AGENT_PORT` for any server
  a test starts.
- New behaviour gets a test through the public interface; a bug fix gets a test that
  fails before the fix.
- Leave no debris: no debug prints, commented-out code, unused imports, dead code, or
  `TODO`s without a Beads id. Scratch files go in `.agent/tmp/` and are deleted when
  done. Stop every process you started.
- Never delete or rewrite anything you didn't create unless the task asks for it.

---

## 5. Issues: Beads, mirrored to GitHub

All work is tracked in Beads (`bd`), stored locally (the default embedded mode: no
server to run). Read it through `bd` commands with `--json`; never read or edit
`.beads/` files directly.

- **Only the lead writes to Beads.** Embedded mode allows a single writer, and parallel
  agents writing at once would conflict. Subagents may read (`bd show <id> --json`) and
  put new findings in their report; the lead files them.
- At the start of a session: `bd ready --json`. If the repo has no `.beads/`, ask the
  user before running `bd init`.
- New work: `bd create "Title" -p <0-3> --json`; link packages with
  `bd dep add <child> <parent>`. Mark a package started with `bd update <id> --claim`
  and finished with `bd close <id>`.
- Mirror to GitHub after closing or creating issues: `bd github sync`. If GitHub sync
  isn't configured for the repo, tell the user once and carry on; see
  `bd github --help`.
- Commit messages reference the Beads ids they close.

---

## 6. Security and health data

- Never commit secrets, `.env` files, real patient data or identifiers; use synthetic
  fixtures. No PHI or PII in logs, errors, analytics or test snapshots.
- Validate every input at the trust boundary; parameterize every query.
- Every authentication or authorization change, including Keycloak configuration, gets a
  security review.

---

## 7. Reports between agents

Every subagent ends with:

```
STATUS: done | partial | blocked
CHANGED: files, or "none"
VERIFIED: what was run, and the result
FINDINGS / OPEN ITEMS: most important first (the lead files these in Beads)
```
