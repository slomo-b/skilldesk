#!/usr/bin/env node
/**
 * Installs the SkillDesk agent integration:
 * - CLI symlink (~/.local/bin/skilldesk) when missing
 * - universal skill in ~/.agents/skills/skilldesk-router (OpenCode, Codex, T3 providers)
 * - Hermes skill in ~/.hermes/skills/productivity/skilldesk-router (when Hermes is present)
 * - global instruction block in OpenCode/Codex AGENTS.md and Hermes SOUL.md
 * - optional marked block in a project AGENTS.md (for T3 Code or any project-scoped agent)
 *
 * Usage:
 *   node integrations/install.mjs [--url URL --key KEY] [--targets auto|opencode,codex,hermes]
 *                                 [--project DIR] [--copy | --link] [--remove] [--dry-run]
 */
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const home = os.homedir();
const skillSource = path.join(here, "skilldesk-router");
const snippetPath = path.join(here, "agents-snippet.md");
const cliSource = path.join(root, "cli", "skilldesk.mjs");

function parseArgs(argv) {
  const out = { targets: "auto", copy: true, dryRun: false, remove: false, skipCli: false };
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
    else if (arg === "--project") out.project = next();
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

function usage() {
  console.log(`SkillDesk agent integration installer

Usage:
  node integrations/install.mjs [options]

Options:
  --url URL            SkillDesk base URL to save in ~/.config/skilldesk/config.json
  --key KEY            API key to save in ~/.config/skilldesk/config.json (never printed)
  --targets LIST       Comma-separated: auto (default), opencode, codex, hermes
  --project DIR        Also upsert the instruction block into DIR/AGENTS.md (T3 Code & projects)
  --copy               Copy the skill files into target skill directories (default)
  --link               Symlink the skill directories to this repository instead of copying
  --skip-cli           Do not create ~/.local/bin/skilldesk
  --remove             Remove installed skill files and marker blocks
  --dry-run            Print planned changes without writing
  -h, --help           Show this help
`);
}

function log(action, file) {
  console.log(`${action.padEnd(8)} ${file}`);
}

function ensureDir(dir, dryRun) {
  if (!dryRun) mkdirSync(dir, { recursive: true });
}

function upsertBlock(file, block, dryRun) {
  const current = existsSync(file) ? readFileSync(file, "utf8") : "";
  const pattern = /<!-- skilldesk:start -->[\s\S]*?<!-- skilldesk:end -->/;
  let next;
  if (pattern.test(current)) {
    next = current.replace(pattern, block.trim()).replace(/\n{3,}/g, "\n\n");
  } else {
    next = current.trimEnd();
    next = next ? `${next}\n\n${block.trim()}\n` : `${block.trim()}\n`;
  }
  if (next === current) {
    log("unchanged", file);
    return;
  }
  if (!dryRun) {
    ensureDir(path.dirname(file), false);
    writeFileSync(file, next, "utf8");
  }
  log(existsSync(file) ? "update" : "create", file);
}

function removeBlock(file, dryRun) {
  if (!existsSync(file)) {
    log("missing", file);
    return;
  }
  const current = readFileSync(file, "utf8");
  const pattern = /\n*<!-- skilldesk:start -->[\s\S]*?<!-- skilldesk:end -->\n*/;
  if (!pattern.test(current)) {
    log("unchanged", file);
    return;
  }
  const next = current.replace(pattern, "\n").trimEnd() + "\n";
  if (!dryRun) writeFileSync(file, next, "utf8");
  log("update", file);
}

function installSkillDir(targetDir, { link, dryRun, remove }) {
  if (remove) {
    if (existsSync(targetDir) || isSymlink(targetDir)) {
      if (!dryRun) rmSync(targetDir, { recursive: true, force: true });
      log("remove", targetDir);
    }
    return;
  }
  if (!dryRun) {
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(path.dirname(targetDir), { recursive: true });
    if (link) {
      symlinkSync(skillSource, targetDir);
    } else {
      mkdirSync(targetDir, { recursive: true });
      writeFileSync(path.join(targetDir, "SKILL.md"), readFileSync(path.join(skillSource, "SKILL.md"), "utf8"), "utf8");
    }
  }
  log(link ? "link" : "install", targetDir);
}

function isSymlink(file) {
  try {
    return lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function linkCli(dryRun, remove) {
  const binDir = path.join(home, ".local", "bin");
  const linkPath = path.join(binDir, "skilldesk");
  if (remove) {
    if (isSymlink(linkPath)) {
      try {
        if (readlinkSync(linkPath) === cliSource) {
          if (!dryRun) unlinkSync(linkPath);
          log("remove", linkPath);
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
        log("unchanged", linkPath);
        return;
      }
    } catch {
      // replace broken/other link only if it points at a skilldesk CLI
    }
    if (!dryRun) unlinkSync(linkPath);
  } else if (existsSync(linkPath)) {
    console.log(`skip     ${linkPath} already exists (not overwriting)`);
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
  log("link", linkPath);
}

function updateConfig(url, key, dryRun) {
  if (url === undefined && key === undefined) return;
  const configPath = process.env.SKILLDESK_CONFIG || path.join(home, ".config", "skilldesk", "config.json");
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
  log(existsSync(configPath) ? "update" : "create", configPath);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    usage();
    return;
  }
  const block = readFileSync(snippetPath, "utf8").trim();
  const requested = args.targets === "auto" ? null : new Set(args.targets.split(",").map((t) => t.trim()).filter(Boolean));
  const detected = {
    opencode: existsSync(path.join(home, ".config", "opencode")),
    codex: existsSync(path.join(home, ".codex")),
    hermes: existsSync(path.join(home, ".hermes")),
  };
  for (const target of requested ?? []) {
    if (!["opencode", "codex", "hermes"].includes(target)) throw new Error(`Unknown target: ${target}`);
  }
  const enabled = (target) => (requested ? requested.has(target) : detected[target]);

  const opencode = enabled("opencode");
  const codex = enabled("codex");
  const hermes = enabled("hermes");
  const universalSkill = path.join(home, ".agents", "skills", "skilldesk-router");
  const hermesSkill = path.join(home, ".hermes", "skills", "productivity", "skilldesk-router");

  if (args.remove) {
    console.log("Removing SkillDesk integration...");
    if (opencode || codex) installSkillDir(universalSkill, { link: false, dryRun: args.dryRun, remove: true });
    if (hermes) installSkillDir(hermesSkill, { link: false, dryRun: args.dryRun, remove: true });
    if (opencode) removeBlock(path.join(home, ".config", "opencode", "AGENTS.md"), args.dryRun);
    if (codex) removeBlock(path.join(home, ".codex", "AGENTS.md"), args.dryRun);
    if (hermes) removeBlock(path.join(home, ".hermes", "SOUL.md"), args.dryRun);
    if (args.project) removeBlock(path.join(path.resolve(args.project), "AGENTS.md"), args.dryRun);
    if (!args.skipCli) linkCli(args.dryRun, true);
    console.log("Done.");
    return;
  }

  console.log(`Installing SkillDesk integration${args.dryRun ? " (dry run)" : ""}...`);
  updateConfig(args.url, args.key, args.dryRun);
  if (!args.skipCli) linkCli(args.dryRun, false);

  if (opencode || codex) {
    installSkillDir(universalSkill, { link: !args.copy, dryRun: args.dryRun, remove: false });
  }
  if (hermes) {
    installSkillDir(hermesSkill, { link: !args.copy, dryRun: args.dryRun, remove: false });
  }

  if (opencode) upsertBlock(path.join(home, ".config", "opencode", "AGENTS.md"), block, args.dryRun);
  if (codex) upsertBlock(path.join(home, ".codex", "AGENTS.md"), block, args.dryRun);
  if (hermes) upsertBlock(path.join(home, ".hermes", "SOUL.md"), block, args.dryRun);
  if (args.project) upsertBlock(path.join(path.resolve(args.project), "AGENTS.md"), block, args.dryRun);

  console.log("\nInstalled targets:");
  console.log(`  OpenCode: ${opencode ? "global skill + AGENTS.md" : "skipped"}`);
  console.log(`  Codex:    ${codex ? "global skill + AGENTS.md (restart Codex to refresh skill list)" : "skipped"}`);
  console.log(`  Hermes:   ${hermes ? "skill + SOUL.md" : "skipped"}`);
  console.log(`  T3 Code:  ${args.project ? `AGENTS.md in ${path.resolve(args.project)}` : "uses global provider skills/instructions; pass --project DIR to add a project AGENTS.md block"}`);
  console.log("\nVerify:");
  console.log("  skilldesk config");
  console.log('  skilldesk route "Our Godot 4 enemy stops chasing after losing sight of the player" --print slug');
  console.log("  hermes skills list | grep skilldesk   # when Hermes is installed");
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
