#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const checks = [];

function pass(name, detail = "") {
  checks.push({ ok: true, name, detail });
}

function fail(name, detail = "") {
  checks.push({ ok: false, name, detail });
}

function checkFile(path, label = path) {
  if (existsSync(resolve(repoRoot, path))) pass(label);
  else fail(label, "missing");
}

function checkJson(path) {
  const fullPath = resolve(repoRoot, path);
  try {
    JSON.parse(readFileSync(fullPath, "utf8"));
    pass(path, "valid JSON");
  } catch (error) {
    fail(path, error.message);
  }
}

checkFile(".agents/plugins/marketplace.json");
checkFile("plugins/codex-claw/.codex-plugin/plugin.json");
checkFile("plugins/codex-claw/hooks.json");
checkFile("plugins/codex-claw/scripts/load-context.mjs");
checkFile("plugins/codex-claw/assets/AGENTS.md");
checkFile("plugins/codex-claw/assets/SOUL.md");

checkJson(".agents/plugins/marketplace.json");
checkJson("plugins/codex-claw/.codex-plugin/plugin.json");
checkJson("plugins/codex-claw/hooks.json");

try {
  const hooks = JSON.parse(readFileSync(resolve(repoRoot, "plugins/codex-claw/hooks.json"), "utf8"));
  if (hooks.hooks?.SessionStart) pass("SessionStart hook configured");
  else fail("SessionStart hook configured", "missing");

  if (hooks.hooks?.UserPromptSubmit) pass("UserPromptSubmit post-compaction hook configured");
  else fail("UserPromptSubmit post-compaction hook configured", "missing");
} catch (error) {
  fail("hook configuration inspection", error.message);
}

const configPath = resolve(homedir(), ".codex", "config.toml");
if (!existsSync(configPath)) {
  fail("~/.codex/config.toml", "missing");
} else {
  const config = readFileSync(configPath, "utf8");
  pass("~/.codex/config.toml", "present");

  for (const needle of ["plugins = true", "codex_hooks = true", "plugin_hooks = true"]) {
    if (config.includes(needle)) pass(`config contains ${needle}`);
    else fail(`config contains ${needle}`, "not found");
  }

  const pluginTable = config.match(/\[plugins\."codex-claw@codex-claw"\][\s\S]*?(?=\n\[|$)/);
  if (!pluginTable) {
    fail('config contains [plugins."codex-claw@codex-claw"]', "not found");
  } else {
    pass('config contains [plugins."codex-claw@codex-claw"]');
    if (/^\s*enabled\s*=\s*true\s*$/m.test(pluginTable[0])) {
      pass("codex-claw plugin enabled");
    } else {
      fail("codex-claw plugin enabled", "enabled = true not found in plugin table");
    }
  }
}

const cacheRoot = resolve(homedir(), ".codex", "plugins", "cache");
if (existsSync(cacheRoot)) {
  pass("~/.codex/plugins/cache", "present");
} else {
  fail("~/.codex/plugins/cache", "missing");
}

let failures = 0;
for (const check of checks) {
  const prefix = check.ok ? "ok" : "missing";
  console.log(`${prefix}: ${check.name}${check.detail ? ` (${check.detail})` : ""}`);
  if (!check.ok) failures += 1;
}

if (failures > 0) {
  console.log("");
  console.log("Some checks failed. Follow README.md, then restart Codex Desktop.");
  process.exitCode = 1;
}
