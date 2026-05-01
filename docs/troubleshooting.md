# Troubleshooting

## Codex does not see CODEX_CLAW_CONTEXT

Check that plugin hooks are enabled in `~/.codex/config.toml`:

```toml
[features]
plugins = true
codex_hooks = true
plugin_hooks = true
```

Restart Codex Desktop after changing config.

## The plugin is not installed

Add the repo as a marketplace again:

```bash
codex plugin marketplace add 100yenadmin/Codex-Claw
```

On macOS Desktop, this may be:

```bash
/Applications/Codex.app/Contents/Resources/codex plugin marketplace add 100yenadmin/Codex-Claw
```

Then enable the plugin:

```toml
[plugins."codex-claw@codex-claw"]
enabled = true
```

## The hook log is missing

Start a new Codex session and then check:

```bash
tail -n 20 ~/.codex/codex-claw-hook.log
```

If the file is missing, the hook likely did not run. Re-check the plugin install and feature flags.

## The hook says it cannot locate the installed script

The hook command looks for:

```text
~/.codex/plugins/cache/*/codex-claw/*/scripts/load-context.mjs
```

Re-run the marketplace install command, then restart Codex. If the plugin cache is somewhere else in your Codex build, update `plugins/codex-claw/hooks.json` to point at the correct installed script path.

## `~/.codex/config.toml` already has `[features]`

TOML cannot have duplicate tables with the same name. Merge the keys:

```toml
[features]
existing_feature = true
plugins = true
codex_hooks = true
plugin_hooks = true
```

## I only want to test whether hooks are visible

Launch Codex with sentinel mode:

```bash
CODEX_CLAW_MODE=sentinel /Applications/Codex.app/Contents/MacOS/Codex
```

Then ask a new session:

```text
Do not use tools. If CODEX_CLAW_SENTINEL is visible, reply FOUND SENTINEL. Otherwise reply NOT FOUND.
```

## I want to temporarily disable context loading

Launch Codex with:

```bash
CODEX_CLAW_MODE=off /Applications/Codex.app/Contents/MacOS/Codex
```

## I installed from GitHub and want my own files loaded

Create `~/.codex/codex-claw.json`:

```json
{
  "agentsPath": "/absolute/path/to/AGENTS.md",
  "soulPath": "/absolute/path/to/SOUL.md",
  "mode": "full",
  "userPromptReinject": "after_compact"
}
```

Restart Codex Desktop after changing this file.

## Context disappears after compaction

Codex Claw uses two mechanisms for this:

- A `SessionStart` `compact` matcher when the runtime emits compaction as a session-start source.
- A `UserPromptSubmit` hook that watches the transcript and reinjects once on the next user prompt after a compaction marker appears.

Make sure your config does not disable prompt-time reinjection:

```json
{
  "userPromptReinject": "after_compact"
}
```

To force reinjection on every prompt while debugging:

```bash
CODEX_CLAW_USER_PROMPT_REINJECT=every_prompt /Applications/Codex.app/Contents/MacOS/Codex
```

Switch it back to `after_compact` afterward to avoid extra token use.
