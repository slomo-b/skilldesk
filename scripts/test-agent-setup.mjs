#!/usr/bin/env node
/**
 * Tests for the self-contained agent setup (`skilldesk setup` / install.sh):
 * harness detection, embedded skill assets, idempotence, --all, --link,
 * --project, --remove, config handling and standalone CLI installation.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const cliPath = path.join(root, "cli", "skilldesk.mjs");
const wrapperPath = path.join(root, "integrations", "install.mjs");
const installSh = path.join(root, "install.sh");

let passed = 0;
function ok(name, condition, detail = "") {
  if (!condition) {
    console.error(`✗ ${name}${detail ? ` — ${detail}` : ""}`);
    throw new Error(`assertion failed: ${name}${detail ? ` — ${detail}` : ""}`);
  }
  passed += 1;
  console.log(`✓ ${name}${detail ? ` — ${detail}` : ""}`);
}

function run(file, args, env, cwd = root) {
  return execFileSync(file, args, { env, encoding: "utf8", cwd, stdio: ["ignore", "pipe", "pipe"] });
}

function makeHome(prefix) {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix));
  const env = {
    ...process.env,
    HOME: dir,
    SKILLDESK_CONFIG: path.join(dir, ".config", "skilldesk", "config.json"),
    SKILLDESK_CACHE_DIR: path.join(dir, ".cache", "skilldesk"),
    NO_COLOR: "1",
  };
  return { dir, env };
}

function read(file) {
  return readFileSync(file, "utf8");
}
function count(text, needle) {
  return text.split(needle).length - 1;
}

const tempDirs = [];
try {
  // -------------------------------------------------------------------------
  console.log("\nAssets and help\n");
  run(process.execPath, [path.join(root, "scripts", "sync-agent-assets.mjs"), "--check"], process.env);
  ok("embedded agent assets are in sync", true);
  const help = run(process.execPath, [cliPath, "setup", "--help"], process.env);
  ok("setup help lists all harnesses", ["OpenCode", "Codex CLI", "Claude", "Cursor", "Hermes", "Pi", "DeepSeek", "Gemini CLI", "Windsurf", "T3 Code"].every((name) => help.includes(name)));

  // -------------------------------------------------------------------------
  console.log("\nDetected harness install (dry run then real)\n");
  {
    const { dir, env } = makeHome("skilldesk-setup-detect-");
    tempDirs.push(dir);
    for (const rel of [".config/opencode", ".codex", ".claude", ".cursor", ".hermes", ".pi", ".dsh", ".gemini", ".codeium/windsurf"]) {
      mkdirSync(path.join(dir, rel), { recursive: true });
    }
    mkdirSync(path.join(dir, ".claude"), { recursive: true });
    writeFileSync(path.join(dir, ".claude", "CLAUDE.md"), "existing claude note\n");
    mkdirSync(path.join(dir, ".codex"), { recursive: true });
    writeFileSync(path.join(dir, ".codex", "AGENTS.md"), "existing codex note\n");
    const project = path.join(dir, "project");
    mkdirSync(project, { recursive: true });
    writeFileSync(path.join(project, "AGENTS.md"), "existing project note\n");

    const setupArgs = ["setup", "--url", "https://example.test", "--key", "sd_live_setup_test_key", "--project", project];
    const dry = run(process.execPath, [cliPath, ...setupArgs, "--dry-run"], env);
    ok("dry run reports planned changes without writing", dry.includes("(dry run)") && !existsSync(path.join(dir, ".agents")) && !existsSync(env.SKILLDESK_CONFIG));

    const out = run(process.execPath, [cliPath, ...setupArgs], env);
    ok("setup detects all present harnesses", ["OpenCode", "Codex CLI", "Claude Code", "Cursor", "Hermes", "Pi", "DeepSeek Harness", "Gemini CLI", "Windsurf"].every((label) => out.includes(label)) && !out.includes("not detected"), "all detected");

    const skillFile = path.join(dir, ".agents", "skills", "skilldesk-router", "SKILL.md");
    ok("universal skill installed with standard frontmatter", existsSync(skillFile) && read(skillFile).startsWith("---\nname: skilldesk-router\n") && read(skillFile).includes("One route per task"));

    const claudeSkill = path.join(dir, ".claude", "skills", "skilldesk-router", "SKILL.md");
    const cursorSkill = path.join(dir, ".cursor", "skills", "skilldesk-router", "SKILL.md");
    const hermesSkill = path.join(dir, ".hermes", "skills", "productivity", "skilldesk-router", "SKILL.md");
    const dshSkill = path.join(dir, ".dsh", "skills", "skilldesk-router", "SKILL.md");
    ok(
      "Claude, Cursor, Hermes and DeepSeek get their own skill dirs; Pi uses universal skill without duplicate",
      [claudeSkill, cursorSkill, hermesSkill, dshSkill].every((f) => existsSync(f) && read(f).includes("SkillDesk Router Skill")) &&
        !existsSync(path.join(dir, ".pi", "agent", "skills", "skilldesk-router")),
      "no Pi collision",
    );

    const instructionFiles = [
      ".config/opencode/AGENTS.md",
      ".codex/AGENTS.md",
      ".claude/CLAUDE.md",
      ".hermes/SOUL.md",
      ".pi/agent/AGENTS.md",
      ".dsh/AGENTS.md",
      ".gemini/GEMINI.md",
      ".codeium/windsurf/memories/global_rules.md",
      path.relative(dir, path.join(project, "AGENTS.md")),
    ].map((rel) => path.join(dir, rel));
    ok(
      "all instruction blocks installed once",
      instructionFiles.every((file) => {
        const text = read(file);
        return text.includes("<!-- skilldesk:start -->") && text.includes("proceed_without_skill") && count(text, "<!-- skilldesk:start -->") === 1;
      }),
      `${instructionFiles.length} files`,
    );
    ok("existing instruction content is preserved", read(path.join(dir, ".claude", "CLAUDE.md")).includes("existing claude note") && read(path.join(dir, ".codex", "AGENTS.md")).includes("existing codex note") && read(path.join(project, "AGENTS.md")).includes("existing project note"));

    const cursorRule = path.join(dir, ".cursor", "rules", "skilldesk-router.mdc");
    const cursorText = read(cursorRule);
    ok("Cursor always-apply rule has frontmatter", cursorText.startsWith("---\n") && cursorText.includes("alwaysApply: true") && cursorText.includes("<!-- skilldesk:start -->"));

    const config = JSON.parse(read(env.SKILLDESK_CONFIG));
    ok("config written with mode 600", config.url === "https://example.test" && config.apiKey === "sd_live_setup_test_key" && (statSync(env.SKILLDESK_CONFIG).mode & 0o777) === 0o600, `mode=${(statSync(env.SKILLDESK_CONFIG).mode & 0o777).toString(8)}`);

    const binLink = path.join(dir, ".local", "bin", "skilldesk");
    ok("CLI symlinked into ~/.local/bin", lstatSync(binLink).isSymbolicLink() && readlinkSync(binLink) === cliPath, readlinkSync(binLink));
    ok("canonical asset materialized", existsSync(path.join(dir, ".local", "share", "skilldesk", "agent", "skilldesk-router", "SKILL.md")));

    const snapshot = new Map([...instructionFiles, cursorRule, skillFile].map((file) => [file, read(file)]));
    const second = run(process.execPath, [cliPath, ...setupArgs], env);
    const changed = [...snapshot.entries()].filter(([file, content]) => read(file) !== content || (file !== skillFile && count(read(file), "<!-- skilldesk:start -->") !== 1)).map(([file]) => file);
    ok("second run is idempotent", second.includes("unchanged") && changed.length === 0, changed.length ? `changed: ${changed.join(", ")}` : "no duplicates");

    // --remove restores user content and removes our files.
    run(process.execPath, [cliPath, "setup", "--remove", "--project", project], env);
    ok(
      "remove deletes skills, rules and blocks but keeps user notes",
      !existsSync(path.join(dir, ".agents", "skills", "skilldesk-router")) &&
        !existsSync(claudeSkill) &&
        !existsSync(cursorSkill) &&
        !existsSync(hermesSkill) &&
        !existsSync(dshSkill) &&
        !existsSync(cursorRule) &&
        read(path.join(dir, ".claude", "CLAUDE.md")).includes("existing claude note") &&
        !read(path.join(dir, ".claude", "CLAUDE.md")).includes("skilldesk:start") &&
        read(path.join(dir, ".codex", "AGENTS.md")).includes("existing codex note") &&
        read(path.join(project, "AGENTS.md")).includes("existing project note") &&
        !read(path.join(project, "AGENTS.md")).includes("skilldesk:start") &&
        !existsSync(binLink),
      "clean removal",
    );
    ok("remove keeps config credentials", existsSync(env.SKILLDESK_CONFIG));
  }

  // -------------------------------------------------------------------------
  console.log("\nClean machine: auto vs --all vs --link\n");
  {
    const { dir, env } = makeHome("skilldesk-setup-clean-");
    tempDirs.push(dir);
    const out = run(process.execPath, [cliPath, "setup", "--url", "https://example.test", "--key", "sd_live_clean_key"], env);
    ok("auto on clean machine installs universal skill only", existsSync(path.join(dir, ".agents", "skills", "skilldesk-router", "SKILL.md")) && !existsSync(path.join(dir, ".claude")) && !existsSync(path.join(dir, ".cursor")) && !existsSync(path.join(dir, ".gemini")) && !existsSync(path.join(dir, ".codeium")), "no harness dirs created");
    ok("auto output tells how to preinstall", out.includes("not detected") && out.includes("--all"), "hint printed");
  }
  {
    const { dir, env } = makeHome("skilldesk-setup-all-");
    tempDirs.push(dir);
    run(process.execPath, [cliPath, "setup", "--all", "--url", "https://example.test", "--key", "sd_live_all_key"], env);
    const expected = [
      ".config/opencode/AGENTS.md",
      ".codex/AGENTS.md",
      ".claude/CLAUDE.md",
      ".claude/skills/skilldesk-router/SKILL.md",
      ".cursor/rules/skilldesk-router.mdc",
      ".cursor/skills/skilldesk-router/SKILL.md",
      ".hermes/SOUL.md",
      ".hermes/skills/productivity/skilldesk-router/SKILL.md",
      ".pi/agent/AGENTS.md",
      ".dsh/AGENTS.md",
      ".dsh/skills/skilldesk-router/SKILL.md",
      ".gemini/GEMINI.md",
      ".codeium/windsurf/memories/global_rules.md",
    ];
    ok("--all preinstalls every supported harness", expected.every((rel) => existsSync(path.join(dir, rel))), `${expected.length} files`);
  }
  {
    const { dir, env } = makeHome("skilldesk-setup-link-");
    tempDirs.push(dir);
    run(process.execPath, [cliPath, "setup", "--targets", "claude,cursor,pi,dsh", "--link", "--skip-cli"], env);
    const universal = path.join(dir, ".agents", "skills", "skilldesk-router");
    const claudeSkill = path.join(dir, ".claude", "skills", "skilldesk-router");
    const dshSkill = path.join(dir, ".dsh", "skills", "skilldesk-router");
    ok(
      "--link symlinks skill dirs to canonical asset (dsh alias works)",
      lstatSync(universal).isSymbolicLink() &&
        lstatSync(claudeSkill).isSymbolicLink() &&
        lstatSync(dshSkill).isSymbolicLink() &&
        readlinkSync(universal) === path.join(dir, ".local", "share", "skilldesk", "agent", "skilldesk-router") &&
        existsSync(path.join(claudeSkill, "SKILL.md")) &&
        existsSync(path.join(dir, ".pi", "agent", "AGENTS.md")) &&
        !existsSync(path.join(dir, ".pi", "agent", "skills")) &&
        existsSync(path.join(dir, ".dsh", "AGENTS.md")) &&
        !existsSync(path.join(dir, ".codex")),
      "targets subset respected",
    );
  }
  {
    const { dir, env } = makeHome("skilldesk-setup-wrapper-");
    tempDirs.push(dir);
    run(process.execPath, [wrapperPath, "--targets", "codex", "--skip-cli"], env);
    ok("integrations/install.mjs wrapper delegates to setup", existsSync(path.join(dir, ".codex", "AGENTS.md")) && existsSync(path.join(dir, ".agents", "skills", "skilldesk-router", "SKILL.md")), "wrapper works");
  }

  {
    const { dir, env } = makeHome("skilldesk-setup-env-");
    tempDirs.push(dir);
    const customPi = path.join(dir, "custom-pi-agent");
    const customDsh = path.join(dir, "custom-dsh-home");
    mkdirSync(customPi, { recursive: true });
    mkdirSync(customDsh, { recursive: true });
    run(process.execPath, [cliPath, "setup", "--skip-cli"], { ...env, PI_CODING_AGENT_DIR: customPi, DSH_HOME: customDsh });
    ok(
      "PI_CODING_AGENT_DIR and DSH_HOME overrides are detected and honored",
      existsSync(path.join(dir, ".agents", "skills", "skilldesk-router", "SKILL.md")) &&
        !existsSync(path.join(customPi, "skills")) &&
        read(path.join(customPi, "AGENTS.md")).includes("<!-- skilldesk:start -->") &&
        existsSync(path.join(customDsh, "skills", "skilldesk-router", "SKILL.md")) &&
        read(path.join(customDsh, "AGENTS.md")).includes("<!-- skilldesk:start -->") &&
        !existsSync(path.join(dir, ".pi")) &&
        !existsSync(path.join(dir, ".dsh")),
      "custom agent dirs used",
    );
  }

  // -------------------------------------------------------------------------
  console.log("\nStandalone install.sh (local source)\n");
  {
    const { dir, env } = makeHome("skilldesk-install-sh-");
    tempDirs.push(dir);
    const project = path.join(dir, "app");
    mkdirSync(project, { recursive: true });
    const installDir = path.join(dir, ".local", "share", "skilldesk", "cli");
    const binDir = path.join(dir, ".local", "bin");
    const out = run(
      "sh",
      [installSh, "--url", "https://example.test", "--key", "sd_live_install_sh", "--targets", "claude,cursor,pi,deepseek,gemini", "--project", project],
      { ...env, SKILLDESK_SOURCE_DIR: root, SKILLDESK_INSTALL_DIR: installDir, SKILLDESK_BIN_DIR: binDir },
    );
    const standaloneCli = path.join(installDir, "skilldesk.mjs");
    ok(
      "install.sh copies standalone CLI files and links binary",
      ["skilldesk.mjs", "gate.mjs", "agent-assets.mjs", "agent-setup.mjs"].every((file) => existsSync(path.join(installDir, file))) &&
        lstatSync(path.join(binDir, "skilldesk")).isSymbolicLink() &&
        readlinkSync(path.join(binDir, "skilldesk")) === standaloneCli,
      "4 files + symlink",
    );
    ok(
      "standalone CLI writes skill/config for requested targets",
      existsSync(path.join(dir, ".claude", "skills", "skilldesk-router", "SKILL.md")) &&
        existsSync(path.join(dir, ".cursor", "rules", "skilldesk-router.mdc")) &&
        existsSync(path.join(dir, ".pi", "agent", "AGENTS.md")) &&
        existsSync(path.join(dir, ".dsh", "AGENTS.md")) &&
        existsSync(path.join(dir, ".gemini", "GEMINI.md")) &&
        existsSync(path.join(project, "AGENTS.md")) &&
        JSON.parse(read(env.SKILLDESK_CONFIG)).url === "https://example.test",
      "setup ran from downloaded CLI",
    );
    const version = run(process.execPath, [standaloneCli, "--version"], env).trim();
    ok("standalone CLI runs without the repository", version === "2.2.0", version);
    const skipped = JSON.parse(run(process.execPath, [standaloneCli, "route", "hi", "--print", "json"], env));
    ok("standalone CLI still self-gates offline", skipped.decision === "skipped" && skipped.gate.reason === "greeting" && skipped.usage.next === "proceed_without_skill", "gate ok");
  }
} finally {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${passed} checks passed.`);
