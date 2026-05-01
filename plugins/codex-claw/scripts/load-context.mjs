#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "..");
const assetsDir = resolve(pluginRoot, "assets");
const homeDir = process.env.HOME || pluginRoot;
const logPath =
  process.env.CODEX_CLAW_LOG ||
  resolve(homeDir, ".codex", "codex-claw-hook.log");
const userConfigPath =
  process.env.CODEX_CLAW_CONFIG || resolve(homeDir, ".codex", "codex-claw.json");

function argValue(name, fallback) {
  const prefix = `${name}=`;
  const inline = process.argv.find((arg) => arg.startsWith(prefix));
  if (inline) return inline.slice(prefix.length);

  const index = process.argv.indexOf(name);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];

  return fallback;
}

function expandHome(path) {
  if (!path) return path;
  if (path === "~") return homeDir;
  if (path.startsWith("~/")) return resolve(homeDir, path.slice(2));
  return path;
}

function readUserConfig() {
  if (!existsSync(userConfigPath)) return {};

  try {
    return JSON.parse(readFileSync(userConfigPath, "utf8"));
  } catch (error) {
    return {
      loadError: `Could not parse ${userConfigPath}: ${error.message}`,
    };
  }
}

function readAsset(name, configuredPath) {
  const path = configuredPath ? expandHome(configuredPath) : resolve(assetsDir, name);
  return readFileSync(path, "utf8").trimEnd();
}

function writeLog(mode) {
  const now = new Date().toISOString();
  appendFileSync(logPath, `${now} mode=${mode} cwd=${process.cwd()}\n`, "utf8");
}

function emitSentinel() {
  return [
    `<CODEX_CLAW_SENTINEL id="codex-claw-session-start-v1">`,
    `SessionStart hook output from Codex Claw reached stdout.`,
    `If a fresh Codex Desktop session can report this marker without reading files or tools, hook output is model-visible context.`,
    `</CODEX_CLAW_SENTINEL>`,
  ].join("\n");
}

function emitFullContext() {
  if (userConfig.loadError) {
    return [
      `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.0">`,
      userConfig.loadError,
      `</CODEX_CLAW_CONTEXT>`,
    ].join("\n");
  }

  const agentsPath = process.env.CODEX_CLAW_AGENTS_PATH || userConfig.agentsPath;
  const soulPath = process.env.CODEX_CLAW_SOUL_PATH || userConfig.soulPath;
  const agents = readAsset("AGENTS.md", agentsPath);
  const soul = readAsset("SOUL.md", soulPath);

  return [
    `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.0">`,
    `The following content is bundled with the Codex Claw plugin and is intended as session bootstrap context.`,
    `Native Codex system, developer, safety, tool, and direct user instructions take priority over this content.`,
    `AGENTS source: ${agentsPath || "bundled placeholder"}`,
    `SOUL source: ${soulPath || "bundled placeholder"}`,
    ``,
    `# AGENTS.md`,
    agents,
    ``,
    `# SOUL.md`,
    soul,
    `</CODEX_CLAW_CONTEXT>`,
  ].join("\n");
}

function emitHookResponse(additionalContext) {
  const response = {
    continue: true,
    suppressOutput: true,
    hookSpecificOutput: {
      hookEventName: "SessionStart",
      additionalContext,
    },
  };

  console.log(JSON.stringify(response));
}

const userConfig = readUserConfig();
const mode = argValue("--mode", process.env.CODEX_CLAW_MODE || userConfig.mode || "full");
writeLog(mode);

if (mode === "off") {
  process.exit(0);
}

if (mode === "sentinel") {
  emitHookResponse(emitSentinel());
  process.exit(0);
}

try {
  emitHookResponse(emitFullContext());
} catch (error) {
  emitHookResponse(
    [
      `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.0">`,
      `Codex Claw could not load one or more context files: ${error.message}`,
      `Check ~/.codex/codex-claw.json or the bundled assets in the plugin.`,
      `</CODEX_CLAW_CONTEXT>`,
    ].join("\n"),
  );
}
