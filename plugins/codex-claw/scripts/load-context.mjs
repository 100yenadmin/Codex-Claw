#!/usr/bin/env node
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
const statePath =
  process.env.CODEX_CLAW_STATE || resolve(homeDir, ".codex", "codex-claw-state.json");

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

function readHookInput() {
  if (process.stdin.isTTY) return {};

  try {
    const raw = readFileSync(0, "utf8").trim();
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function readAsset(name, configuredPath) {
  const path = configuredPath ? expandHome(configuredPath) : resolve(assetsDir, name);
  return readFileSync(path, "utf8").trimEnd();
}

function writeLog(mode) {
  const now = new Date().toISOString();
  mkdirSync(dirname(logPath), { recursive: true });
  appendFileSync(
    logPath,
    `${now} hook=${hookEventName} mode=${mode} cwd=${process.cwd()}\n`,
    "utf8",
  );
}

function readState() {
  if (!existsSync(statePath)) return {};

  try {
    return JSON.parse(readFileSync(statePath, "utf8"));
  } catch {
    return {};
  }
}

function writeState(state) {
  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

function transcriptPathFromInput(input) {
  const path = input.transcript_path || input.transcriptPath;
  return typeof path === "string" && path.length > 0 ? path : undefined;
}

function readCompactionState(transcriptPath) {
  if (!transcriptPath || !existsSync(transcriptPath)) {
    return { count: 0, fingerprint: "" };
  }

  const content = readFileSync(transcriptPath, "utf8");
  const markers = [
    `"type":"compaction"`,
    `"type": "compaction"`,
    `"ContextCompaction"`,
    `"contextCompaction"`,
    `"context_compacted"`,
    `"ContextCompactedEvent"`,
  ];

  const compactionLines = content
    .split(/\r?\n/)
    .filter((line) => markers.some((marker) => line.includes(marker)));
  const fingerprint = createHash("sha256").update(compactionLines.join("\n")).digest("hex");

  return {
    count: compactionLines.length,
    fingerprint,
  };
}

function shouldInjectOnUserPrompt(input) {
  const policy =
    process.env.CODEX_CLAW_USER_PROMPT_REINJECT ||
    userConfig.userPromptReinject ||
    "after_compact";

  if (policy === "off" || policy === "never" || policy === "false") return false;
  if (policy === "always" || policy === "every_prompt") return true;

  const transcriptPath = transcriptPathFromInput(input);
  if (!transcriptPath) return false;

  const compaction = readCompactionState(transcriptPath);
  const compactionCount = compaction.count;
  if (compactionCount === 0) return false;

  const key = transcriptPath;
  const state = readState();
  const priorCount = Number(state[key]?.compactionCount || 0);
  const priorFingerprint = String(state[key]?.fingerprint || "");

  if (compactionCount <= priorCount && compaction.fingerprint === priorFingerprint) {
    return false;
  }

  state[key] = {
    compactionCount,
    fingerprint: compaction.fingerprint,
    injectedAt: new Date().toISOString(),
  };
  writeState(state);
  return true;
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
      `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.1">`,
      userConfig.loadError,
      `</CODEX_CLAW_CONTEXT>`,
    ].join("\n");
  }

  const agentsPath = process.env.CODEX_CLAW_AGENTS_PATH || userConfig.agentsPath;
  const soulPath = process.env.CODEX_CLAW_SOUL_PATH || userConfig.soulPath;
  const agents = readAsset("AGENTS.md", agentsPath);
  const soul = readAsset("SOUL.md", soulPath);

  return [
    `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.1">`,
    `The following content is bundled with the Codex Claw plugin and is intended as session bootstrap context.`,
    `Native Codex system, developer, safety, tool, and direct user instructions take priority over this content.`,
    `Hook event: ${hookEventName}`,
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

function emitHookResponse(additionalContext, eventName = hookEventName) {
  const response = {
    continue: true,
    suppressOutput: true,
    hookSpecificOutput: {
      hookEventName: eventName,
      additionalContext,
    },
  };

  console.log(JSON.stringify(response));
}

function emitNoopResponse() {
  console.log(JSON.stringify({ continue: true, suppressOutput: true }));
}

const userConfig = readUserConfig();
const hookInput = readHookInput();
const hookEventName =
  argValue("--hook-event", process.env.CODEX_CLAW_HOOK_EVENT || hookInput.hook_event_name || "SessionStart");
const mode = argValue("--mode", process.env.CODEX_CLAW_MODE || userConfig.mode || "full");
writeLog(mode);

if (mode === "off") {
  process.exit(0);
}

if (mode === "sentinel") {
  emitHookResponse(emitSentinel());
  process.exit(0);
}

if (hookEventName === "UserPromptSubmit" && !shouldInjectOnUserPrompt(hookInput)) {
  emitNoopResponse();
  process.exit(0);
}

try {
  emitHookResponse(emitFullContext());
} catch (error) {
  emitHookResponse(
    [
      `<CODEX_CLAW_CONTEXT source="codex-claw" version="0.1.1">`,
      `Codex Claw could not load one or more context files: ${error.message}`,
      `Check ~/.codex/codex-claw.json or the bundled assets in the plugin.`,
      `</CODEX_CLAW_CONTEXT>`,
    ].join("\n"),
  );
}
