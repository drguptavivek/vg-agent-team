# Agent team for Claude Code, Codex and Antigravity

Your main session is the **lead**: it takes your prompt, tracks the work in Beads,
delegates to a small team of agents, integrates and commits. The same team, standards
and model tiers work in all three tools. Standing rule: keep it simple.

## The team

Five core agents, three used only when needed.

| Agent | Job | Claude Code | Codex | Antigravity |
|---|---|---|---|---|
| **lead** (main session) | Talks to you, tracks Beads, delegates, integrates, commits | Opus, medium | GPT-6.2 Sol | Orchestrator planner (Neon or Carbon) |
| planner | Explores the code, designs modules and interfaces, splits work into packages, sets performance budgets | Opus, high | Sol, high | Neon |
| executor | Implements one package with tests in its own worktree; several run in parallel | Sonnet, medium | GPT-6 Luna, high | Hydrogen |
| test-runner | Runs suites one at a time through the repo lock; reports failures and flaky tests | Sonnet, low | Luna, high | Hydrogen |
| reviewer | Correctness, simplicity, module design, performance smells, tests, commit readiness | Opus, medium | Sol, medium | Neon |
| security-reviewer | Auth and Keycloak, inputs, secrets, dependencies, health-data exposure | Opus, high | Sol, high | Neon or Carbon |
| plan-advisor *(when needed)* | Senior check of plans that are big or hard to undo | Fable, high | GPT-6.2 Astra, high | Carbon |
| profiler *(when needed)* | Measures latency, memory, queries, async blocking, races, bundle size | Opus, medium | Sol, medium | Neon |
| docs-manager *(when needed)* | Updates docs and policies; sweeps for stale docs | Sonnet, medium | Luna, high | Hydrogen |

A small, clear fix goes executor → test-runner → reviewer → commit, and nothing more.
The reviewers are read-only; their findings become new work for an executor.

## How the lead is told to use the team

You don't call the team explicitly. The installer puts the standards
(`standards/AGENTS.md`) where every new session loads them: imported from
`~/.claude/CLAUDE.md` for Claude Code and placed in `~/.codex/AGENTS.md` for Codex.
Section 1 of that file is the lead's playbook: when to use which agent, the flow from
intake to commit, and to keep going until the Beads issues are closed.

For each project, copy `templates/project-AGENTS.md` into the repo as `AGENTS.md` and
fill in the commands, stack, rules and budgets. Add a `CLAUDE.md` containing `@AGENTS.md`
so Claude Code reads the same file.

## What keeps the code clean and fast

- **Simple first.** The planner picks the simplest design and fewest packages; the
  reviewer flags anything that doesn't earn its place.
- **Deep modules, simple interfaces.** One decision hidden per module, one public
  surface (`__init__.py` / `index.ts`), dependencies pointing one way, no pass-through
  layers. The reviewer notes design debt; the lead files it in Beads.
- **Performance.** Budgets for hot paths; the profiler measures when hot paths, queries,
  I/O or concurrency change, before releases, and every few features. No speed claims
  without numbers.
- **Cleanup.** The reviewer blocks commits with debug code, scratch files or secrets.
  `agent-cleanup` removes merged agent worktrees and branches and lists servers left
  running.
- **No colliding tests.** `agent-test-lock` makes test, benchmark and profiler runs take
  turns per repository across all worktrees and gives each run a free `$AGENT_PORT`. In
  Claude Code, a hook blocks test commands not run through the lock.

## Beads

Work is tracked in Beads (`bd`) in its default local embedded mode, with no server, and
mirrored to GitHub Issues with `bd github sync`. Only the lead writes to Beads, because
embedded mode allows one writer at a time; other agents read issues and report findings
for the lead to file.

Set up GitHub sync once per repo; `bd github --help` shows the settings (the repository
owner and name).

## Install (Mac)

```bash
git clone <this repo> && cd agent-team
./install.sh --dry-run   # see what will change
./install.sh
```

Safe to rerun after `git pull`. Your own content in `CLAUDE.md`, `~/.codex/AGENTS.md`
and `config.toml` is kept; only the marked agent-team block is replaced. The installer
warns about agents of yours with the same names, and if `~/.local/bin` isn't on your
`PATH`.

For Antigravity, see `antigravity/README.md`: it imports the Claude Code setup.

## Use

Start a session as usual (`claude`, or `codex -m gpt-6.2-sol`) and describe the work:

- "Add consent withdrawal to the patient app."
- "Fix: export fails for visits with no diagnosis. Small change."
- "Periodic check: profile the five busiest endpoints."

Codex spawns agents only when instructions ask it to. The standards do ask, but adding
"use the team" to a prompt makes sure.

## Worktrees: one thing to know

In Claude Code each executor gets its own copy of the repo, so executors can run in
parallel safely. That copy starts from the **default branch**, not your current branch,
so the lead names a base branch in each brief and executors merge it first.

## Customize

- **Change an agent:** edit `claude/agents/<name>.md`, then rerun `./install.sh`. It
  regenerates the Codex agents; don't edit `codex/` by hand.
- **Change models:** `sync/models.json` (Codex and Antigravity) and the `model` /
  `effort` lines in the Claude agent files.
- **Guard the lead's test commands too** (optional), in `~/.claude/settings.json`:

  ```json
  { "hooks": { "PreToolUse": [ { "matcher": "Bash",
      "hooks": [{ "type": "command", "command": "$HOME/.local/bin/agent-guard-tests" }] } ] } }
  ```

## Layout

```
standards/AGENTS.md          team standards and lead playbook (single source)
templates/project-AGENTS.md  per-project AGENTS.md to copy into each repo
claude/agents/*.md           agents (single source for every tool)
sync/models.json             model tiers per tool
sync/generate.py             builds codex/ and antigravity/MODELS.md
codex/                       generated Codex agents and config snippet
antigravity/                 import steps and model map
bin/agent-test-lock          serialized test runs + $AGENT_PORT
bin/agent-guard-tests        Claude Code hook: blocks unlocked test commands
bin/agent-cleanup            removes merged agent worktrees and scratch files
install.sh
```
