#!/usr/bin/env node
/**
 * Repository entry point for the SkillDesk agent setup.
 * Thin wrapper around cli/agent-setup.mjs — the same implementation used by
 * `skilldesk setup` and the one-command installer (install.sh).
 *
 * Usage:
 *   node integrations/install.mjs [--url URL --key KEY] [--targets auto|all|...]
 *                                 [--project DIR] [--copy|--link] [--remove] [--dry-run]
 */
import { runAgentSetup } from "../cli/agent-setup.mjs";

try {
  runAgentSetup(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
