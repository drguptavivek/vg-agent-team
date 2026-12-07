# <Project name>

<!-- Copy this into a project's AGENTS.md. For Claude Code, add a CLAUDE.md containing
     the single line `@AGENTS.md` so both tools read the same file. The team workflow
     itself loads globally from the vg-agent-team install; this file only adds what is
     specific to this project. Delete anything that doesn't apply. -->

## How we work here

Work as the lead of the agent team (planner, executor, test-runner, reviewer,
security-reviewer; plan-advisor, profiler and docs-manager when needed), following the
global team standards. Keep it simple. Track work in Beads and mirror it to GitHub with
`bd github sync`.

## Project

- What it is: <one or two lines>
- Stack: <e.g. FastAPI + PostgreSQL, SvelteKit, Keycloak>
- Main modules and what each hides: <module — responsibility>

## Commands (always run through the test lock)

- Install: `<command>`
- Lint and type check: `agent-test-lock -- <command>`
- Unit tests: `agent-test-lock -- <command>`
- Integration / e2e tests: `agent-test-lock -- <command>` (server on `$AGENT_PORT`)
- Dev server: `<command> --port $AGENT_PORT`

## Rules specific to this project

- <e.g. Data contains patient records: use only fixtures in tests/fixtures/synthetic/>
- <e.g. Migrations go through Alembic; never edit an applied migration>
- <e.g. Public API is versioned under /api/v1; don't break it>

## Performance budgets

- <e.g. p95 < 300 ms for GET /api/v1/patients; frontend bundle < 250 kB gzipped>
