#!/usr/bin/env node
// vg-agent-team: install the agent team once, in ~/.agents, and link it into
// Claude Code, Codex and Antigravity.
//
//   npx github:drguptavivek/vg-agent-team            install or update
//   npx github:drguptavivek/vg-agent-team --dry-run  show what would change
//   npx github:drguptavivek/vg-agent-team --copy     copy files instead of symlinking
//   npx github:drguptavivek/vg-agent-team uninstall  remove everything it installed
//
// No dependencies; Node 18+.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PKG = path.dirname(fileURLToPath(import.meta.url));
const HOME = os.homedir();
const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const COPY = args.has("--copy");
const UNINSTALL = args.has("uninstall");

const home = (...p) => path.join(HOME, ...p);
const STORE = home(".agents", "vg-agent-team");            // standards, scripts, generated files
const AGENTS = home(".agents", "agents");                  // canonical agent definitions
const MANIFEST = path.join(STORE, "manifest.json");
const BEGIN = "<!-- vg-agent-team:begin -->";
const END = "<!-- vg-agent-team:end -->";
const tilde = (p) => p.replace(HOME, "~");

const log = (msg) => console.log(msg);
const act = (msg, fn) => { log(`  ${DRY ? "would " : ""}${msg}`); if (!DRY) fn(); };

// ---------- manifest: what this tool created, so updates and uninstall touch only that

function readManifest() {
  try { return JSON.parse(fs.readFileSync(MANIFEST, "utf8")); } catch { return { paths: [] }; }
}
const previous = readManifest();
const owned = new Set(previous.paths);
const created = [];

function isOurs(p) {
  if (owned.has(p)) return true;
  try { return fs.readlinkSync(p).startsWith(home(".agents")); } catch { return false; }
}

// ---------- file helpers

function exists(p) { try { fs.lstatSync(p); return true; } catch { return false; } }

function backupIfForeign(dest) {
  if (exists(dest) && !isOurs(dest)) {
    act(`back up your ${tilde(dest)} to ${path.basename(dest)}.bak`, () => fs.renameSync(dest, dest + ".bak"));
  }
}

function writeFile(dest, content, mode) {
  backupIfForeign(dest);
  act(`write ${tilde(dest)}`, () => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.rmSync(dest, { force: true });
    fs.writeFileSync(dest, content, mode ? { mode } : undefined);
  });
  created.push(dest);
}

function link(target, dest) {
  backupIfForeign(dest);
  act(`${COPY ? "copy" : "link"} ${tilde(dest)} -> ${tilde(target)}`, () => {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.rmSync(dest, { force: true });
    if (COPY) fs.copyFileSync(target, dest);
    else fs.symlinkSync(target, dest);
  });
  created.push(dest);
}

// Replace or append our marked block in a file the user also owns.
function upsertBlock(file, body) {
  const block = `${BEGIN}\n${body.trimEnd()}\n${END}\n`;
  const text = exists(file) ? fs.readFileSync(file, "utf8") : "";
  const re = new RegExp(`${BEGIN}[\\s\\S]*?${END}\\n?`);
  const next = re.test(text) ? text.replace(re, block) : (text.trim() ? text.trimEnd() + "\n\n" + block : block);
  if (next !== text) act(`update the vg-agent-team block in ${tilde(file)}`, () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, next);
  });
}

function removeBlock(file) {
  if (!exists(file)) return;
  const text = fs.readFileSync(file, "utf8");
  const next = text.replace(new RegExp(`\\n*${BEGIN}[\\s\\S]*?${END}\\n?`), "\n");
  if (next !== text) act(`remove the vg-agent-team block from ${tilde(file)}`, () => fs.writeFileSync(file, next.trimStart()));
}

// Instruction files: symlink when the file is absent or already ours, otherwise add a
// marked block so the user's own instructions are kept.
function instructions(file, standardsPath, blockBody) {
  if (!exists(file) || isOurs(file)) link(standardsPath, file);
  else upsertBlock(file, blockBody);
}

// ---------- agents: parse frontmatter, generate the Codex TOML

function parseAgent(file) {
  const text = fs.readFileSync(file, "utf8");
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${path.basename(file)}: missing frontmatter`);
  const fields = {};
  for (const line of m[1].split("\n")) {
    const f = line.match(/^([A-Za-z][\w-]*):\s*(.+?)\s*$/);   // top-level scalars only
    if (f) fields[f[1]] = f[2];
  }
  return { fields, body: m[2].trim() + "\n" };
}

const READ_ONLY = new Set(["plan-advisor", "reviewer", "security-reviewer"]);

function codexToml({ fields, body }, models) {
  const tier = models.tiers[fields.model];
  if (!tier) throw new Error(`agent ${fields.name}: no tier '${fields.model}' in models.json`);
  const effort = tier.codex_effort || models.effort_map[fields.effort || "medium"] || "medium";
  const preamble =
    `You are the ${fields.name.replace(/-/g, " ")} on an agent team. Team standards are in your ` +
    `global AGENTS.md; follow them. In Codex, agent names use underscores (plan_advisor, ` +
    `test_runner). Where these instructions mention Claude Code-only features (isolated ` +
    `worktrees, agent memory), use the closest Codex equivalent or skip that step.`;
  const s = (v) => JSON.stringify(v);
  const multi = (v) => '"""\n' + v.replace(/\\/g, "\\\\").replace(/"""/g, '\\"\\"\\"') + '"""';
  return [
    `# Generated by vg-agent-team from ~/.agents/agents/${fields.name}.md`,
    `name = ${s(fields.name.replace(/-/g, "_"))}`,
    `description = ${s(fields.description)}`,
    `model = ${s(tier.codex_model)}`,
    `model_reasoning_effort = ${s(effort)}`,
    `sandbox_mode = ${s(READ_ONLY.has(fields.name) ? "read-only" : "workspace-write")}`,
    `developer_instructions = ${multi(preamble + "\n\n" + body)}`,
    "",
  ].join("\n");
}

// ---------- install

function install() {
  const models = JSON.parse(fs.readFileSync(path.join(PKG, "models.json"), "utf8"));
  const standards = path.join(STORE, "AGENTS.md");
  const standardsText = fs.readFileSync(path.join(PKG, "standards", "AGENTS.md"), "utf8");

  log(`Shared store: ${tilde(STORE)} and ${tilde(AGENTS)}`);
  writeFile(standards, standardsText);
  fs.readdirSync(path.join(PKG, "templates")).forEach((f) =>
    writeFile(path.join(STORE, "templates", f), fs.readFileSync(path.join(PKG, "templates", f), "utf8")));

  const agentFiles = fs.readdirSync(path.join(PKG, "agents")).filter((f) => f.endsWith(".md")).sort();
  const agents = [];
  for (const f of agentFiles) {
    const src = path.join(PKG, "agents", f);
    const agent = parseAgent(src);
    agents.push(agent);
    writeFile(path.join(AGENTS, f), fs.readFileSync(src, "utf8"));
    writeFile(path.join(STORE, "codex", f.replace(/\.md$/, ".toml")), codexToml(agent, models));
  }

  log("Claude Code");
  for (const f of agentFiles) link(path.join(AGENTS, f), home(".claude", "agents", f));
  upsertBlock(home(".claude", "CLAUDE.md"), `# Agent team\n@${tilde(standards)}`);

  log("Codex");
  for (const f of agentFiles) {
    const toml = f.replace(/\.md$/, ".toml").replace(/-/g, "_");
    link(path.join(STORE, "codex", f.replace(/\.md$/, ".toml")), home(".codex", "agents", toml));
  }
  instructions(home(".codex", "AGENTS.md"), standards, standardsText);
  const cfg = home(".codex", "config.toml");
  const cfgText = exists(cfg) ? fs.readFileSync(cfg, "utf8") : "";
  if (/^\[agents\]/m.test(cfgText)) {
    if (!new RegExp(`^max_depth\\s*=\\s*${models.codex_agents.max_depth}\\s*$`, "m").test(cfgText)) log(`  ${tilde(cfg)} already has [agents]; set max_depth = ${models.codex_agents.max_depth} there so only the lead starts agents`);
  } else {
    const { max_threads, max_depth } = models.codex_agents;
    act(`add [agents] to ${tilde(cfg)}`, () => {
      fs.mkdirSync(path.dirname(cfg), { recursive: true });
      fs.appendFileSync(cfg, `\n[agents]\nmax_threads = ${max_threads}\nmax_depth = ${max_depth}\n`);
    });
  }

  log("Antigravity");
  for (const f of agentFiles) link(path.join(AGENTS, f), home(".gemini", "config", "agents", f));
  instructions(home(".gemini", "AGENTS.md"), standards, standardsText);

  log("Helper scripts");
  for (const f of fs.readdirSync(path.join(PKG, "scripts"))) {
    const dest = path.join(STORE, "bin", f);
    writeFile(dest, fs.readFileSync(path.join(PKG, "scripts", f), "utf8"), 0o755);
    link(dest, home(".local", "bin", f));
  }
  if (!(process.env.PATH || "").split(path.delimiter).includes(home(".local", "bin"))) {
    log('  ! ~/.local/bin is not on your PATH. Add to ~/.zshrc: export PATH="$HOME/.local/bin:$PATH"');
  }

  globalGitignore();

  // Remove things an earlier version installed that this version no longer ships.
  for (const p of previous.paths) {
    if (!created.includes(p) && exists(p) && isOurs(p)) act(`remove stale ${tilde(p)}`, () => fs.rmSync(p, { force: true }));
  }
  if (!DRY) fs.writeFileSync(MANIFEST, JSON.stringify({ version: pkgVersion(), paths: created }, null, 2));

  log(`\nDone: ${agents.length} agents for Claude Code, Codex and Antigravity. Start a new session to pick them up.`);
  log(`Per-project template: ${tilde(path.join(STORE, "templates", "project-AGENTS.md"))}`);
}

function globalGitignore() {
  let file = "";
  try { file = execFileSync("git", ["config", "--global", "core.excludesFile"], { encoding: "utf8" }).trim(); } catch {}
  if (!file) file = path.join(process.env.XDG_CONFIG_HOME || home(".config"), "git", "ignore");
  file = file.replace(/^~(?=\/)/, HOME);
  const text = exists(file) ? fs.readFileSync(file, "utf8") : "";
  if (!text.split("\n").includes(".agent/")) {
    act(`add .agent/ to ${tilde(file)}`, () => {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, (text && !text.endsWith("\n") ? "\n" : "") + ".agent/\n");
    });
  }
}

function pkgVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(PKG, "package.json"), "utf8")).version; } catch { return "0"; }
}

// ---------- uninstall

function uninstall() {
  for (const p of previous.paths) {
    if (exists(p) && isOurs(p)) {
      act(`remove ${tilde(p)}`, () => fs.rmSync(p, { force: true }));
      if (exists(p + ".bak")) act(`restore ${tilde(p)}.bak`, () => fs.renameSync(p + ".bak", p));
    }
  }
  removeBlock(home(".claude", "CLAUDE.md"));
  removeBlock(home(".codex", "AGENTS.md"));
  removeBlock(home(".gemini", "AGENTS.md"));
  act(`remove ${tilde(STORE)}`, () => fs.rmSync(STORE, { recursive: true, force: true }));
  log("Left in place: the [agents] table in ~/.codex/config.toml and .agent/ in your global gitignore.");
}

try {
  if (args.has("-h") || args.has("--help")) {
    log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 9).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  } else if (UNINSTALL) uninstall();
  else install();
  if (DRY) log("\n(dry run: nothing was changed)");
} catch (err) {
  console.error(`vg-agent-team: ${err.message}`);
  process.exit(1);
}
