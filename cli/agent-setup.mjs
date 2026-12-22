/**
 * Self-contained SkillDesk agent setup.
 *
 * Used by `skilldesk setup` and by integrations/install.mjs. Embedded skill and
 * instruction assets (cli/agent-assets.mjs) mean a standalone CLI install can
 * configure every supported harness without a repository clone.
 *
 * Supported harnesses:
 *   OpenCode, Codex CLI, Claude Code, Cursor, Hermes, Pi, DeepSeek Harness (dsh),
 *   Gemini CLI, Windsurf, plus T3 Code / generic projects via --project DIR.
 */
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { AGENTS_SNIPPET, SKILL_MARKDOWN } from "./agent-assets.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CLI_SOURCE = path.join(HERE, "skilldesk.mjs");
const SKILL_NAME = "skilldesk-router";

export const HARNESSES = {
  opencode: {
    label: "OpenCode",
    detect: [".config/opencode"],
    skillRoots: [],
    blocks: [".config/opencode/AGENTS.md"],
  },
  codex: {
    label: "Codex CLI",
    detect: [".codex"],
    skillRoots: [],
    blocks: [".codex/AGENTS.md"],
  },
  claude: {
    label: "Claude Code",
    detect: [".claude"],
    skillRoots: [".claude/skills"],
    blocks: [".claude/CLAUDE.md"],
  },
  cursor: {
    label: "Cursor",
    detect: [".cursor"],
    skillRoots: [".cursor/skills"],
    blocks: [],
    cursorRules: [".cursor/rules/skilldesk-router.mdc"],
  },
  hermes: {
    label: "Hermes",
    detect: [".hermes"],
    skillRoots: [".hermes/skills/productivity"],
    blocks: [".hermes/SOUL.md"],
  },
  pi: {
    label: "Pi",
    detect: [".pi"],
    // Pi already discovers the universal ~/.agents/skills root; installing a
    // second copy under ~/.pi/agent/skills would trigger a name-collision warning.
    skillRoots: [],
    blocks: [".pi/agent/AGENTS.md"],
  },
  deepseek: {
    label: "DeepSeek Harness",
    detect: [".dsh"],
    skillRoots: [".dsh/skills"],
    blocks: [".dsh/AGENTS.md"],
  },
  gemini: {
    label: "Gemini CLI",
    detect: [".gemini"],
    skillRoots: [],
    blocks: [".gemini/GEMINI.md"],
  },
  windsurf: {
    label: "Windsurf",
    detect: [".codeium/windsurf"],
    skillRoots: [],
    blocks: [".codeium/windsurf/memories/global_rules.md"],
  },
};

const ALL_TARGETS = Object.keys(HARNESSES);

function resolveEnvPath(value, home, cwd) {
  let expanded = String(value);
  if (expanded === "~") expanded = home;
  else if (expanded.startsWith("~/")) expanded = path.join(home, expanded.slice(2));
  return path.resolve(cwd, expanded);
}

/** Resolve harness paths, honoring documented environment overrides for Pi and DeepSeek Harness. */
function resolveHarnessSpec(id, home, env, cwd) {
  const def = HARNESSES[id];
  if (id === "pi") {
    const agentDir = env.PI_CODING_AGENT_DIR ? resolveEnvPath(env.PI_CODING_AGENT_DIR, home, cwd) : path.join(home, ".pi", "agent");
    return {
      label: def.label,
      detectPaths: [agentDir, path.join(home, ".pi")],
      skillRoots: [],
      blocks: [path.join(agentDir, "AGENTS.md")],
      cursorRules: [],
    };
  }
  if (id === "deepseek") {
    const dshHome = env.DSH_HOME ? resolveEnvPath(env.DSH_HOME, home, cwd) : path.join(home, ".dsh");
    return {
      label: def.label,
      detectPaths: [dshHome, path.join(home, ".dsh")],
      skillRoots: [path.join(dshHome, "skills")],
      blocks: [path.join(dshHome, "AGENTS.md")],
      cursorRules: [],
    };
  }
  return {
    label: def.label,
    detectPaths: (def.detect ?? []).map((rel) => path.join(home, rel)),
    skillRoots: (def.skillRoots ?? []).map((rel) => path.join(home, rel)),
    blocks: (def.blocks ?? []).map((rel) => path.join(home, rel)),
    cursorRules: (def.cursorRules ?? []).map((rel) => path.join(home, rel)),
  };
}
const CURSOR_HEADER = `---
description: SkillDesk routing — route substantial tasks once via the skilldesk CLI, skip trivial work locally.
alwaysApply: true
---

`;
const CURSOR_RULE_CONTENT = `${CURSOR_HEADER}${AGENTS_SNIPPET.trim()}\n`;
const BLOCK_PATTERN = /<!-- skilldesk:start -->[\s\S]*?<!-- skilldesk:end -->/;

function parseArgs(argv) {
  const out = {
    url: undefined,
    key: undefined,
    targets: "auto",
    projects: [],
    copy: true,
    dryRun: false,
    remove: false,
    skipCli: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${arg}`);
      i += 1;
      return value;
    };
    if (arg === "--url") out.url = next();
    else if (arg === "--key") out.key = next();
    else if (arg === "--targets") out.targets = next();
    else if (arg === "--all") out.targets = "all";
    else if (arg === "--project") out.projects.push(next());
    else if (arg === "--copy") out.copy = true;
    else if (arg === "--link") out.copy = false;
    else if (arg === "--dry-run") out.dryRun = true;
    else if (arg === "--remove") out.remove = true;
    else if (arg === "--skip-cli") out.skipCli = true;
    else if (arg === "--help" || arg === "-h") out.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return out;
}

export function setupUsage() {
  return `SkillDesk agent setup

Usage:
  skilldesk setup [options]

Options:
  --url URL            SkillDesk base URL to save in ~/.config/skilldesk/config.json
  --key KEY            API key to save in ~/.config/skilldesk/config.json (never printed)
  --targets LIST       auto (default: detected harnesses), all, or a comma-separated list:
                       ${ALL_TARGETS.join(", ")}
  --all                Shorthand for --targets all (preinstall for harnesses not installed yet)
  --project DIR        Also upsert the instruction block into DIR/AGENTS.md (T3 Code & projects);
                       may be passed multiple times
  --copy               Copy the skill files into target skill directories (default)
  --link               Symlink target skill directories to the canonical SkillDesk asset
  --skip-cli           Do not create ~/.local/bin/skilldesk
  --remove             Remove installed skill files, rule files and marker blocks
  --dry-run            Print planned changes without writing
  -h, --help           Show this help

What gets installed (auto-detected unless --targets is given):
  universal  ~/.agents/skills/skilldesk-router/SKILL.md (always)
  OpenCode   ~/.config/opencode/AGENTS.md
  Codex CLI  ~/.codex/AGENTS.md
  Claude     ~/.claude/skills/skilldesk-router/SKILL.md + ~/.claude/CLAUDE.md
  Cursor     ~/.cursor/skills/skilldesk-router/SKILL.md + ~/.cursor/rules/skilldesk-router.mdc
  Hermes     ~/.hermes/skills/productivity/skilldesk-router/SKILL.md + ~/.hermes/SOUL.md
  Pi         ~/.pi/agent/AGENTS.md (skill via universal ~/.agents/skills alias;
             honors PI_CODING_AGENT_DIR)
  DeepSeek   ~/.dsh/skills/skilldesk-router/SKILL.md + ~/.dsh/AGENTS.md (alias: dsh)
             (honors DSH_HOME)
  Gemini CLI ~/.gemini/GEMINI.md (skill via universal ~/.agents/skills alias)
  Windsurf   ~/.codeium/windsurf/memories/global_rules.md
  T3 Code    inherits global provider instructions; add --project DIR for project AGENTS.md

Every install is idempotent. The skill's CLI gate skips trivial tasks locally and caches identical routes,
so agents only call the SkillDesk API when a route is actually worthwhile.
`;
}

function displayPath(file, home) {
  const resolvedHome = path.resolve(home);
  const resolved = path.resolve(file);
  if (resolved === resolvedHome) return "~";
  if (resolved.startsWith(`${resolvedHome}${path.sep}`)) return `~${resolved.slice(resolvedHome.length)}`;
  return resolved;
}

function isSymlink(file) {
  try {
    return lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function writeTextIfChanged(file, content, { dryRun, mode, log, home, quietUnchanged = false }) {
  const exists = existsSync(file);
  const current = exists ? readFileSync(file, "utf8") : null;
  if (current === content) {
    if (!quietUnchanged) log("unchanged", displayPath(file, home));
    return false;
  }
  if (!dryRun) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content, { encoding: "utf8", ...(mode !== undefined ? { mode } : {}) });
    if (mode !== undefined) {
      try {
        chmodSync(file, mode);
      } catch {
        // best effort on non-POSIX filesystems
      }
    }
  }
  log(exists ? "update" : "create", displayPath(file, home));
  return true;
}

function upsertBlock(file, block, { dryRun, log, home }) {
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  let next;
  if (BLOCK_PATTERN.test(current)) {
    next = current.replace(BLOCK_PATTERN, block.trim()).replace(/\n{3,}/g, "\n\n");
  } else {
    next = current.trimEnd();
    next = next ? `${next}\n\n${block.trim()}\n` : `${block.trim()}\n`;
  }
  if (next === current) {
    log("unchanged", displayPath(file, home));
    return;
  }
  if (!dryRun) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, next, "utf8");
  }
  log(existsSync(file) ? "update" : "create", displayPath(file, home));
}

function removeBlock(file, { dryRun, log, home }) {
  if (!existsSync(file)) {
    log("missing", displayPath(file, home));
    return;
  }
  const current = readFileSync(file, "utf8");
  if (!BLOCK_PATTERN.test(current)) {
    log("unchanged", displayPath(file, home));
    return;
  }
  const next = `${current.replace(/\n*<!-- skilldesk:start -->[\s\S]*?<!-- skilldesk:end -->\n*/, "\n").trimEnd()}\n`;
  if (!dryRun) writeFileSync(file, next, "utf8");
  log("update", displayPath(file, home));
}

function upsertCursorRule(file, { dryRun, log, home }) {
  const exists = existsSync(file);
  const current = exists ? readFileSync(file, "utf8") : "";
  let next;
  if (current.trim() === CURSOR_RULE_CONTENT.trim()) {
    log("unchanged", displayPath(file, home));
    return;
  }
  if (!exists) {
    next = CURSOR_RULE_CONTENT;
  } else if (BLOCK_PATTERN.test(current)) {
    next = current.replace(BLOCK_PATTERN, AGENTS_SNIPPET.trim());
    if (!/^---\r?\n/.test(next.trimStart())) next = CURSOR_HEADER + next;
  } else if (/^---\r?\n/.test(current)) {
    next = `${current.trimEnd()}\n\n${AGENTS_SNIPPET.trim()}\n`;
  } else {
    next = `${CURSOR_HEADER}${current.trimEnd()}\n\n${AGENTS_SNIPPET.trim()}\n`;
  }
  if (!dryRun) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, next, "utf8");
  }
  log(exists ? "update" : "create", displayPath(file, home));
}

function removeCursorRule(file, { dryRun, log, home }) {
  if (!existsSync(file)) {
    log("missing", displayPath(file, home));
    return;
  }
  const current = readFileSync(file, "utf8");
  const ours = current.includes("<!-- skilldesk:start -->") || current.includes("## SkillDesk skill routing");
  if (!ours) {
    log("unchanged", displayPath(file, home));
    return;
  }
  if (!dryRun) rmSync(file, { force: true });
  log("remove", displayPath(file, home));
}

function installSkillDir(targetDir, assetSkillDir, { link, dryRun, remove, log, home }) {
  if (remove) {
    if (existsSync(targetDir) || isSymlink(targetDir)) {
      if (!dryRun) rmSync(targetDir, { recursive: true, force: true });
      log("remove", displayPath(targetDir, home));
    }
    return;
  }
  if (dryRun) {
    log(link ? "link" : "install", displayPath(targetDir, home));
    return;
  }
  if (existsSync(targetDir) || isSymlink(targetDir)) rmSync(targetDir, { recursive: true, force: true });
  mkdirSync(path.dirname(targetDir), { recursive: true });
  if (link) {
    symlinkSync(assetSkillDir, targetDir);
  } else {
    mkdirSync(targetDir, { recursive: true });
    writeFileSync(path.join(targetDir, "SKILL.md"), SKILL_MARKDOWN, "utf8");
  }
  log(link ? "link" : "install", displayPath(targetDir, home));
}

function linkCli(cliSource, { dryRun, remove, log, home }) {
  const binDir = path.join(home, ".local", "bin");
  const linkPath = path.join(binDir, "skilldesk");
  if (remove) {
    if (isSymlink(linkPath)) {
      try {
        if (readlinkSync(linkPath) === cliSource) {
          if (!dryRun) unlinkSync(linkPath);
          log("remove", displayPath(linkPath, home));
        }
      } catch {
        // ignore
      }
    }
    return;
  }
  if (isSymlink(linkPath)) {
    try {
      if (readlinkSync(linkPath) === cliSource) {
        log("unchanged", displayPath(linkPath, home));
        return;
      }
    } catch {
      // replace broken/other skilldesk link
    }
    if (!dryRun) unlinkSync(linkPath);
  } else if (existsSync(linkPath)) {
    log("skip", `${displayPath(linkPath, home)} (already exists, not overwriting)`);
    return;
  }
  if (!dryRun) {
    mkdirSync(binDir, { recursive: true });
    symlinkSync(cliSource, linkPath);
    try {
      chmodSync(cliSource, 0o755);
    } catch {
      // best effort
    }
  }
  log("link", displayPath(linkPath, home));
}

function updateConfig(configPath, url, key, { dryRun, log, home }) {
  if (url === undefined && key === undefined) return;
  let config = {};
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, "utf8"));
    } catch {
      config = {};
    }
  }
  if (url !== undefined) {
    if (!/^https?:\/\//i.test(url)) throw new Error("--url must start with http:// or https://");
    config.url = url.replace(/\/+$/, "");
  }
  if (key !== undefined) {
    if (!key.trim()) throw new Error("--key must not be empty");
    config.apiKey = key.trim();
  }
  if (!dryRun) {
    mkdirSync(path.dirname(configPath), { recursive: true, mode: 0o700 });
    writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    try {
      chmodSync(configPath, 0o600);
    } catch {
      // best effort
    }
  }
  log(existsSync(configPath) ? "update" : "create", displayPath(configPath, home));
}

export function runAgentSetup(argv, options = {}) {
  const args = parseArgs(argv);
  const log = options.log ?? ((action, file) => console.log(`${action.padEnd(9)} ${file}`));
  if (args.help) {
    console.log(setupUsage());
    return 0;
  }

  const home = options.home ?? os.homedir();
  const cwd = options.cwd ?? process.cwd();
  const env = options.env ?? process.env;
  const cliSource = options.cliSource ?? DEFAULT_CLI_SOURCE;
  const configPath = options.configPath ?? env.SKILLDESK_CONFIG ?? path.join(home, ".config", "skilldesk", "config.json");
  const specs = Object.fromEntries(ALL_TARGETS.map((id) => [id, resolveHarnessSpec(id, home, env, cwd)]));

  const requested =
    args.targets === "auto"
      ? null
      : args.targets === "all"
        ? new Set(ALL_TARGETS)
        : new Set(
            args.targets
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
              .map((t) => (t === "dsh" ? "deepseek" : t)),
          );
  for (const target of requested ?? []) {
    if (!ALL_TARGETS.includes(target)) {
      throw new Error(`Unknown target: ${target}. Supported: auto, all, ${ALL_TARGETS.join(", ")}`);
    }
  }
  const enabled = (id) => (requested ? requested.has(id) : specs[id].detectPaths.some((p) => existsSync(p)));
  const activeTargets = ALL_TARGETS.filter(enabled);

  const assetRoot = path.join(home, ".local", "share", "skilldesk", "agent");
  const assetSkillDir = path.join(assetRoot, SKILL_NAME);
  const assetSkillFile = path.join(assetSkillDir, "SKILL.md");
  const universalSkillDir = path.join(home, ".agents", "skills", SKILL_NAME);

  const skillDestinations = new Map();
  skillDestinations.set(universalSkillDir, "universal");
  for (const target of activeTargets) {
    for (const root of specs[target].skillRoots) {
      const dest = path.join(root, SKILL_NAME);
      if (!skillDestinations.has(dest)) skillDestinations.set(dest, target);
    }
  }

  if (args.remove) {
    console.log("Removing SkillDesk agent integration...");
    for (const dest of skillDestinations.keys()) {
      installSkillDir(dest, assetSkillDir, { link: !args.copy, dryRun: args.dryRun, remove: true, log, home });
    }
    for (const target of activeTargets) {
      for (const file of specs[target].blocks) removeBlock(file, { dryRun: args.dryRun, log, home });
      for (const file of specs[target].cursorRules) removeCursorRule(file, { dryRun: args.dryRun, log, home });
    }
    for (const project of args.projects) removeBlock(path.join(path.resolve(cwd, project), "AGENTS.md"), { dryRun: args.dryRun, log, home });
    if (!args.dryRun && existsSync(assetRoot)) rmSync(assetRoot, { recursive: true, force: true });
    if (!args.skipCli) linkCli(cliSource, { dryRun: args.dryRun, remove: true, log, home });
    console.log("Done.");
    return 0;
  }

  console.log(`Installing SkillDesk agent integration${args.dryRun ? " (dry run)" : ""}...`);
  updateConfig(configPath, args.url, args.key, { dryRun: args.dryRun, log, home });
  if (!args.skipCli) linkCli(cliSource, { dryRun: args.dryRun, remove: false, log, home });

  // Canonical embedded skill asset (used by --link and kept for reference in standalone installs).
  writeTextIfChanged(assetSkillFile, SKILL_MARKDOWN, { dryRun: args.dryRun, log, home, quietUnchanged: true });
  writeTextIfChanged(path.join(assetRoot, "agents-snippet.md"), AGENTS_SNIPPET, { dryRun: args.dryRun, log, home, quietUnchanged: true });

  for (const dest of skillDestinations.keys()) {
    installSkillDir(dest, assetSkillDir, { link: !args.copy, dryRun: args.dryRun, remove: false, log, home });
  }

  for (const target of activeTargets) {
    for (const file of specs[target].blocks) {
      upsertBlock(file, AGENTS_SNIPPET, { dryRun: args.dryRun, log, home });
    }
    for (const file of specs[target].cursorRules) {
      upsertCursorRule(file, { dryRun: args.dryRun, log, home });
    }
  }
  for (const project of args.projects) {
    upsertBlock(path.join(path.resolve(cwd, project), "AGENTS.md"), AGENTS_SNIPPET, { dryRun: args.dryRun, log, home });
  }

  console.log("\nInstalled targets:");
  console.log(`  Universal:        ${displayPath(universalSkillDir, home)} (shared by OpenCode, Codex, Cursor, Gemini, Pi, DeepSeek & other skill-aware agents)`);
  for (const target of ALL_TARGETS) {
    const spec = specs[target];
    if (enabled(target)) {
      const parts = [];
      for (const root of spec.skillRoots) parts.push(`skill ${displayPath(path.join(root, SKILL_NAME), home)}`);
      for (const file of spec.blocks) parts.push(displayPath(file, home));
      for (const file of spec.cursorRules) parts.push(displayPath(file, home));
      console.log(`  ${spec.label.padEnd(17)} ${parts.length > 0 ? parts.join(" + ") : "via universal skill"}`);
    } else {
      console.log(`  ${spec.label.padEnd(17)} not detected (use --all or --targets ${target} to preinstall)`);
    }
  }
  console.log(`  ${"T3 Code".padEnd(17)} ${args.projects.length > 0 ? args.projects.map((p) => displayPath(path.join(path.resolve(cwd, p), "AGENTS.md"), home)).join(", ") : "uses global provider instructions; pass --project DIR for a project AGENTS.md"}`);

  const configured = existsSync(configPath);
  console.log("\nVerify:");
  console.log(`  ${configured ? "skilldesk config" : "skilldesk config --url https://skilldesk.169.58.168.180.sslip.io --key sd_live_..."}`);
  console.log('  skilldesk route "hi" --print json        # local skip, no API call');
  console.log('  skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print slug');
  console.log("  skilldesk stats --json");
  return 0;
}
