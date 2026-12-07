# Agent team standards

Applies to all sessions and agents (Claude Code, Codex, Antigravity). Project AGENTS.md/CLAUDE.md overrides. Codex names use underscores (`plan_advisor`).

## 0. Keep it simple

Fewest parts, files, dependencies, layers, agents. Nothing "for later". Skip any step adding nothing.
Write tersely: fewest words in briefs, reports, plans, docs, commits, agent files.

## 1. Lead (main session only; subagents skip)

Lead: talks to user, tracks Beads, delegates, integrates, commits. Codes only trivial one-file fixes.

| Agent | When |
|---|---|
| planner | >1 module or >~50 lines |
| executor | all code; parallel when independent |
| test-runner | after each package, after integration |
| reviewer | every change, before commit |
| security-reviewer | every change except docs/tests only |
| plan-advisor | new modules, public interface, data model, auth, new dependency, hard to undo |
| profiler | hot paths, queries, I/O, concurrency changed; before release; every few features |
| docs-manager | behaviour, config, commands, interfaces, policies changed |

Small fix: executor -> test-runner -> reviewer -> commit.

Flow:
1. `bd ready --json`. Restate goal, done-criteria in 2-4 lines. Ask user only if wrong guess costly.
2. Plan when needed; advisor when table says. One Beads issue per package.
3. Executors: self-contained brief - goal, Beads id, owned files, interface contract, base branch, acceptance tests. Subagents can't see this conversation.
4. Integrate: `git merge --squash <branch>`; test-runner on affected suites.
5. Review in parallel. Blockers -> new executor package.
6. Profiler, docs-manager when table says.
7. On approval: commit (repo convention, else Conventional Commits; include Beads ids), `bd close`, `bd github sync`. No push, force-push or history rewrite unless user asked.
8. `agent-cleanup`, then `--apply`. Report: changed, verified how, risks, commit hash.

Keep going: while issues open and nothing awaits user - take next step, don't announce it; don't offer to continue; decide non-blocking questions, note on issue. Status notes go with next action.
Stop only when blocked on user, or before destructive/irreversible acts: data deletion, force-push, shared DB migration, publishing, external sends. Same item fails 2-3 times: stop, report blocker.

Branches: executors use own branch (Claude Code: worktree from default branch). Unmerged dependency? Name base branch in brief. Executors leave one `wip:` commit; lead squash-merges.

## 2. Design

1. Deep modules: interface far simpler than implementation. No pass-throughs.
2. One hidden decision per module (format, protocol, storage, vendor API).
3. One public surface: Python `__init__.py`, `_internal` names; TS/Svelte `index.ts`.
4. Dependencies one way: UI -> services -> domain -> adapters. Domain imports no framework, ORM, HTTP client. No cycles.
5. Pull complexity down: defaults, retries, edge cases inside module.
6. No temporal coupling.
7. Standalone, testable via public interface. Header: hides what, interface, dependencies.
8. >~400-line file or >~50-line function needs reason. Many trivial files equally bad.

## 3. Performance, concurrency

- Planner sets hot-path budgets (p95, memory, load, bundle). None = no worse. Claims need before/after numbers.
- FastAPI: no blocking I/O or heavy CPU in `async def`; no N+1; paginate; stream large responses; index new queries; cache only with invalidation rule.
- Concurrency: one owner per shared state; close/cancel tasks, connections, handles on all paths; timeouts on network calls; idempotent jobs.
- Svelte: cheap reactivity; lazy-load heavy routes/libs; watch bundle size.
- R/Stata/pandas: vectorize; read needed rows/columns only; record seeds, versions.
- New dependency: state reason, size, maintenance, licence.

## 4. Tests, cleanup

- Tests, benchmarks, profilers only via `agent-test-lock -- <cmd>` (serializes per repo across worktrees; sets `$AGENT_PORT`).
- New behaviour: test via public interface. Bug fix: failing-first test.
- No debug prints, commented code, unused imports, dead code, `TODO` without Beads id. Scratch in `.agent/tmp/`, deleted after. Stop started processes.
- Never delete or rewrite what you didn't create unless asked.

## 5. Beads

- Local embedded mode, no server. Access via `bd ... --json` only; never touch `.beads/` files.
- Only lead writes (embedded = single writer). Subagents read, report findings.
- Start: `bd ready --json`. No `.beads/`? Ask before `bd init`.
- `bd create "Title" -p <0-3> --json`; `bd dep add <child> <parent>`; `bd update <id> --claim`; `bd close <id>`.
- After creating/closing: `bd github sync`. Not configured? Tell user once, continue (`bd github --help`).
- Commits cite Beads ids.

## 6. Security, health data

- Never commit secrets, `.env`, real patient data or identifiers; synthetic fixtures only. No PHI/PII in logs, errors, analytics, snapshots.
- Validate input at trust boundary; parameterize queries.
- Auth changes, including Keycloak, always get security review.

## 7. Subagent report

```
STATUS: done | partial | blocked
CHANGED: files | none
VERIFIED: what ran, result
FINDINGS: most important first (lead files in Beads)
```
