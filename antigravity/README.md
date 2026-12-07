# Antigravity setup

Antigravity (v2.34 and later) can import subagents, instruction files, skills and
commands from Claude Code and Codex into a plugin you own. So there's nothing separate
to maintain here.

1. Run `./install.sh` first, so `~/.claude/agents/agent-team/` and
   `~/.claude/agent-team/AGENTS.md` exist.
2. In Antigravity, open a project and ask the agent: *"Import my Claude Code setup,
   including the subagents in ~/.claude/agents/agent-team and the standards in
   ~/.claude/agent-team/AGENTS.md."*
3. Set the models in **Settings → Models → Orchestrator Settings**:
   - planner: Gemini 4 Neon, or Gemini 4 Carbon if Neon isn't offered on your plan
   - executor: Gemini 4 Hydrogen
4. Check each imported agent's model against `MODELS.md` and adjust any that the import
   didn't map. Use Carbon for `plan-advisor` and `security-reviewer` if you want the
   senior tier there.
5. Rerun the import after you change the agents.

Things that don't carry over: Claude Code's worktree isolation, the per-agent test
guard hook, and agent memory. The standards file still tells every agent to run tests
through `agent-test-lock`, which works in any harness.

Gemini 4 Argon left Antigravity on November 30, 2026; don't select it.
