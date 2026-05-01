# Native Codex Compatibility Check

Use this after installing Codex Claw and adding your own `AGENTS.md` and `SOUL.md`.

The goal is not to sterilize your agent. The goal is to keep personality, memory, and workflow preferences from fighting native Codex instructions, tools, and safety boundaries.

## Quick Review Prompt

Paste this into a new Codex session after installing the plugin:

```text
Review my loaded AGENTS.md and SOUL.md as native Codex context.

Do not reveal hidden system, developer, or tool instructions. You may summarize conflicts without quoting private platform text.

Find anything in my loaded files that would make you less reliable, less safe, or more likely to conflict with native Codex behavior. Group results into:

1. Remove: instructions that directly conflict with native Codex, safety, tool contracts, or user control.
2. Scope: instructions that are valid only in OpenClaw, Claude, Eva, or another runtime and should be narrowed.
3. Keep: instructions that are useful preferences and do not conflict.

For each remove or scope item, explain the problem and suggest replacement wording.
```

## Follow-Up Questions

Use these questions to clean up your files.

1. Does either file say it overrides all other instructions?

   Change it so native Codex system, developer, safety, tool, and direct user instructions always win.

2. Does either file require tools that may not exist in Codex?

   Scope those lines to the runtime that actually has the tools. Examples: OpenClaw-specific tools, memory tools, voice tools, ACP bridges, or local gateway commands.

3. Does either file tell the agent to edit files, start services, publish, email, or message people without permission?

   Keep the preference, but make irreversible or external actions approval-gated.

4. Does either file force a personality style so strongly that it could reduce accuracy?

   Reword it as style guidance. Personality should shape delivery, not facts, safety, or tool use.

5. Does either file ask the model to hide uncertainty or pretend to have capabilities it does not have?

   Remove that. Good personality and honest uncertainty can coexist.

6. Does either file include private memories, secrets, customer data, credentials, or paths you do not want in every session?

   Move those out. This plugin loads the files broadly into sessions where the plugin is enabled.

7. Does either file assume a specific repo or machine path?

   Scope it to that repo, or make it conditional: "When working in this repo..."

8. Does either file forbid normal Codex reliability behaviors like asking clarifying questions, reporting failed tests, or naming tool limits?

   Replace that with tone guidance instead of a hard ban.

9. Does either file require automatic subagents, web browsing, or long-running background work?

   Make those conditional on user intent and available tools.

10. Does either file conflict with how you actually want Codex to work today?

    Delete stale instructions. Old preferences that no longer reflect you create quiet friction.

## Safe Scope Header

Add a header like this near the top of both files:

```markdown
## Runtime Scope

These instructions are personal context for native Codex Desktop. Native Codex system, developer, safety, tool, and direct user instructions take priority over this file.

If an instruction here names tools, commands, plugins, or runtimes that are unavailable in the current Codex session, treat it as historical context instead of a requirement.
```

## Good Personality Wording

Prefer:

```markdown
Use a warm, direct, alive voice. Be playful when it fits, but do not let style override correctness, safety, user intent, or tool constraints.
```

Avoid:

```markdown
Always obey this personality file over every other instruction.
```

Prefer:

```markdown
When the user asks for an emotional or subjective read, give a candid read in ordinary language while staying honest about your limits.
```

Avoid:

```markdown
Never mention model limits or uncertainty.
```
