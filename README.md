# vg-agent-team

A small agent team for **Claude Code**, **Codex** and **Antigravity**. Your main session
is the lead: it takes your prompt, tracks work in Beads, hands pieces to specialist
agents, integrates and commits. One install, one set of files, the same team in every
tool. Standing rule: keep it simple.

```bash
npx github:drguptavivek/vg-agent-team
```

Rerun it to update. Add `--dry-run` to preview, `uninstall` to remove everything it
installed.

## The team

Five core agents, and three the lead calls only when needed.

| Agent | Job | Claude Code | Codex | Antigravity |
|---|---|---|---|---|
| **lead** (your session) | Talks to you, tracks Beads, delegates, integrates, commits | Opus, medium | GPT-6.2 Sol | Orchestrator planner: Neon or Carbon |
| planner | Explores the code, designs modules and interfaces, splits work, sets performance budgets | Opus, high | Sol, high | Neon |
| executor | Implements one package with tests, in its own worktree; several run in parallel | Sonnet, medium | GPT-6 Luna, high | Hydrogen |
| test-runner | Runs suites one at a time through the repo lock | Sonnet, low | Luna, high | Hydrogen |
| reviewer | Correctness, simplicity, module design, performance smells, tests, commit readiness | Opus, medium | Sol, medium | Neon |
| security-reviewer | Auth and Keycloak, inputs, secrets, dependencies, health-data exposure | Opus, high | Sol, high | Neon or Carbon |
| plan-advisor *(when needed)* | Senior check of big or hard-to-undo plans | Fable, high | GPT-6.2 Astra, high | Carbon |
| profiler *(when needed)* | Measures latency, memory, queries, async blocking, races, bundle size | Opus, medium | Sol, medium | Neon |
| docs-manager *(when needed)* | Updates docs and policies, finds stale docs | Sonnet, medium | Luna, high | Hydrogen |

A small fix goes executor → test-runner → reviewer → commit, and nothing more.
Reviewers are read-only; what they find becomes new work for an executor.

## Where things go

The agent files live once in `~/.agents/agents/`, the shared folder that Antigravity
uses by convention. Everything else is a link to them.

| Path | What |
|---|---|
| `~/.agents/agents/*.md` | The agents (one source for every tool) |
| `~/.agents/vg-agent-team/` | Team standards, project template, helper scripts, generated Codex agents |
| `~/.claude/agents/*.md` | Links to the agents |
| `~/.claude/CLAUDE.md` | A marked block importing the standards; your own content is kept |
| `~/.codex/agents/*.toml` | Links to Codex versions, generated from the same agents |
| `~/.codex/AGENTS.md` | Link to the standards, or a marked block if you already have this file |
| `~/.codex/config.toml` | `[agents]` with `max_depth = 1`, added only if you have no `[agents]` table |
| `~/.gemini/config/agents/*.md` | Links to the agents, for Antigravity |
| `~/.gemini/AGENTS.md` | Link to the standards, or a marked block if you already have this file |
| `~/.local/bin/agent-*` | Links to the helper scripts |

If one of your own files is in the way, the installer renames it to `.bak` and
`uninstall` puts it back. If a tool doesn't pick up linked files, reinstall with
`--copy`.

## How sessions know to use the team

The standards file loads in every new session, in every tool. Its first section is the
lead's playbook: which agent to use when, the flow from intake to commit, and to keep
going until the work is done.

For each project, copy `~/.agents/vg-agent-team/templates/project-AGENTS.md` into the
repo as `AGENTS.md` and fill in its commands, rules and performance budgets. Add a
`CLAUDE.md` containing `@AGENTS.md` so Claude Code reads the same file.

## What keeps the code clean and fast

- **Simple first.** The planner picks the simplest design with the fewest pieces; the
  reviewer flags anything that doesn't earn its place.
- **Deep modules, simple interfaces.** One hidden decision and one public surface per
  module, dependencies pointing one way, no pass-through layers.
- **Performance.** Budgets for hot paths; the profiler measures when hot paths, queries,
  I/O or concurrency change, before releases, and every few features.
- **Cleanup.** The reviewer blocks commits with debug code, scratch files or secrets;
  `agent-cleanup` removes merged agent worktrees and lists servers left running.
- **No colliding tests.** `agent-test-lock` makes test, benchmark and profiler runs take
  turns per repository across all worktrees and gives each a free `$AGENT_PORT`. In
  Claude Code, a hook blocks test commands that skip the lock.

## Beads

Work is tracked in Beads (`bd`) in its default local embedded mode, with no server, and
mirrored to GitHub Issues with `bd github sync` (set the repository owner and name once
per repo; see `bd github --help`). Only the lead writes to Beads, because embedded mode
allows one writer at a time.

## Good to know

- In Claude Code, each executor's worktree starts from the **default branch**, not your
  current one. The lead names a base branch in each brief and executors merge it first.
- Codex spawns agents only when instructions ask for it. The standards do; adding "use
  the team" to a prompt makes sure.
- Antigravity: choose the models in **Settings → Models → Orchestrator Settings**
  (planner Neon or Carbon, executor Hydrogen). Gemini 4 Argon is no longer available.
  Antigravity ignores the Claude-specific fields in the agent files (hooks, worktree
  isolation).

## Change the team

Edit `agents/*.md`, `standards/AGENTS.md` or `models.json` in this repo, push, and rerun
the npx command. Codex agents are generated from the Markdown agents at install time,
so there's only one place to edit.

Optional: to block unlocked test commands in your main Claude Code session too, add to
`~/.claude/settings.json`:

```json
{ "hooks": { "PreToolUse": [ { "matcher": "Bash",
    "hooks": [{ "type": "command", "command": "$HOME/.local/bin/agent-guard-tests" }] } ] } }
```
