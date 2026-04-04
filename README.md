# claw_code

Native OpenClaw plugin that exposes a user-friendly unified tool:

- `claw_code`

and keeps the underlying sub-tools for compatibility/debug:

- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

The unified `claw_code` tool accepts:

- `action=bash`
- `action=read`
- `action=edit`
- `action=glob`
- `action=grep`
- `action=ls`
- `action=summary`
- `action=manifest`
- `action=commands`
- `action=tools`
- `action=route`
- `action=bootstrap`
- `action=show-command`
- `action=show-tool`

## What it does

This plugin gives OpenClaw a coding/file-ops tool surface backed by the staged Python workspace from:

- <https://github.com/ultraworkers/claw-code>

It is designed so users can mostly say "use `claw_code`" instead of remembering many separate tools.

## Integration status

Current architecture is intentionally hybrid:

- **Bridged into the staged `claw-code` Python workspace** via `python -m src.main ...`:
  - `summary`
  - `manifest`
  - `commands`
  - `tools`
  - `route`
  - `bootstrap`
  - `show-command`
  - `show-tool`
- **Still handled locally inside this plugin for compatibility/dev speed**:
  - `bash`
  - `read`
  - `edit`
  - `glob`
  - `grep`
  - `ls`

So this repo is no longer just probing the staged workspace; it actively bridges selected runtime/inventory actions into it. At the same time, it is **not yet** a full native embedding of the entire upstream harness/runtime.

## Repo contents

- `openclaw.plugin.json`
- `package.json`
- `tsconfig.json`
- `src/index.ts`

## Requirements

- Node.js 22+
- Python 3.10+
- OpenClaw installed
- A staged local checkout of `ultraworkers/claw-code`

Suggested staging path:

```bash
~/.config/openclaw/.staging/claw-code
```

## Install

### 1) Clone the repo

```bash
git clone https://github.com/dinhlinh86/claw_code.git
cd claw_code
```

### 2) Build the plugin

```bash
npm install
npm run build
```

### 3) Install into OpenClaw

```bash
openclaw plugins install .
openclaw plugins enable claw-code
```

If OpenClaw warns about unsafe install:

```bash
openclaw plugins install . --dangerously-force-unsafe-install
```

### 4) Configure plugin entry

Set plugin config under `plugins.entries.claw-code.config`:

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "enabled": true,
        "config": {
          "workspaceRoot": "/home/YOUR_USER/projects",
          "clawCodeRoot": "/home/YOUR_USER/.config/openclaw/.staging/claw-code",
          "pythonPath": "python3",
          "allowBash": false,
          "enableAllTools": false
        }
      }
    }
  }
}
```

Notes:

- `workspaceRoot` is the default working directory for relative paths.
- `clawCodeRoot` points at the staged `ultraworkers/claw-code` checkout used by bridge actions.
- If omitted, the plugin defaults to `~/.openclaw/workspace`.
- `allowBash` defaults to `false`.
- filesystem actions are sandboxed to `workspaceRoot`; relative and absolute paths that escape it are rejected.
- The code reads plugin config from `api.pluginConfig`.

### 5) Allow the tools

Recommended config style:

```json
{
  "tools": {
    "profile": "coding",
    "alsoAllow": [
      "claw_code",
      "claw_bash",
      "claw_file_read",
      "claw_file_edit",
      "claw_glob",
      "claw_grep",
      "claw_ls"
    ]
  }
}
```

Why `alsoAllow` instead of `allow`?

- `alsoAllow` adds the plugin tools on top of the existing coding profile.
- Using `tools.allow` alone can switch you into a restrictive allowlist mode and make tool visibility behave in surprising ways.

### 6) Restart the gateway

```bash
openclaw gateway restart
```

## Usage

### Preferred: unified tool

Examples:

```text
Use claw_code with action=ls path=/home/me/project
Use claw_code with action=read path=README.md
Use claw_code with action=bash command="git status" cwd=/home/me/project
Use claw_code with action=glob pattern="**/*.ts" cwd=/home/me/project
Use claw_code with action=grep pattern="claw_code" path=/home/me/project
Use claw_code with action=edit path=file.txt old_string="foo" new_string="bar"
```

### Action reference

#### `action=bash`

Fields:

- `command` required
- `cwd` optional

Note:

- disabled by default unless `allowBash=true`

#### `action=read`

Fields:

- `path` required
- `start_line` optional
- `end_line` optional

#### `action=edit`

Fields:

- `path` required
- `old_string` required
- `new_string` required

Note:

- `old_string` must match **exactly once** in the file; ambiguous multi-match edits are rejected.

#### `action=glob`

Fields:

- `pattern` required
- `cwd` optional

#### `action=grep`

Fields:

- `pattern` required
- `path` optional
- `include` optional

#### `action=ls`

Fields:

- `path` required

#### `action=summary`

Render the staged claw-code workspace summary via `python -m src.main summary`.

#### `action=manifest`

Render the staged claw-code workspace manifest.

#### `action=commands`

Fields:

- `limit` optional
- `query` optional
- `no_plugin_commands` optional
- `no_skill_commands` optional

#### `action=tools`

Fields:

- `limit` optional
- `query` optional
- `simple_mode` optional
- `no_mcp` optional

#### `action=route`

Fields:

- `prompt` required
- `limit` optional

#### `action=bootstrap`

Fields:

- `prompt` required
- `limit` optional

#### `action=show-command`

Fields:

- `name` required

#### `action=show-tool`

Fields:

- `name` required

## Optional direct sub-tools

If you want the model to call the narrower tools directly, these are still available:

- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

## Verify

### Inspect plugin

```bash
openclaw plugins inspect claw-code --json
openclaw plugins doctor
```

### Fresh-session smoke test

```bash
openclaw agent --session-id debug-claw-code-verify \
  --message 'Use tool claw_code. First action=summary. Then reply only TOOL_OK=yes/no and HEAD=<first heading line>.' \
  --thinking minimal \
  --timeout 120 \
  --json
```

## Troubleshooting

### Tool appears in `plugins inspect` but not in chat

Usually fix with:

1. confirm `tools.alsoAllow` includes `claw_code`
2. restart gateway
3. start a fresh session if your current session still has the old tool snapshot

### Config validation error for `workspaceRoot`

Wrong:

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "workspaceRoot": "/some/path"
      }
    }
  }
}
```

Right:

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "config": {
          "workspaceRoot": "/some/path"
        }
      }
    }
  }
}
```

## Origin

This plugin wraps a staged local checkout of:

- <https://github.com/ultraworkers/claw-code>

and exposes it as a native OpenClaw plugin.

## Release note — v2.0.0

- Added a real Python CLI bridge into the staged `ultraworkers/claw-code` workspace for `summary`, `manifest`, `commands`, `tools`, `route`, `bootstrap`, `show-command`, and `show-tool`.
- Pinned the OpenClaw dependency to `2026.3.28` for better install stability.
- Hardened local file operations so paths stay inside `workspaceRoot`.
- Disabled bash by default behind `allowBash=true`.
- Added automated tests for bridge actions, path sandboxing, read/edit behavior, and bash gating.

## Prompt for another OpenClaw to install or update this plugin

Use this prompt with another OpenClaw agent:

```text
Update or install the OpenClaw plugin `claw-code` from https://github.com/dinhlinh86/claw_code to version `v2.0.0`.

Requirements:
- stage `ultraworkers/claw-code` locally if it is missing
- use `allowBash=false`
- keep file operations inside the configured workspace root

Do these steps:
1. Clone or update `dinhlinh86/claw_code`
2. Checkout tag `v2.0.0`
3. Run `npm install` and `npm test`
4. Install/link the plugin into OpenClaw
5. Configure `plugins.entries.claw-code.config` with:
   - `workspaceRoot`
   - `clawCodeRoot`
   - `pythonPath=python3`
   - `allowBash=false`
6. Ensure the tool policy allows `claw_code`
7. Restart the gateway
8. Verify with:
   - `openclaw plugins inspect claw-code --json`
   - one smoke test using `claw_code action=summary`

Return a concise report with:
- installed version
- plugin path
- configured `clawCodeRoot`
- smoke test result
- anything still broken
```
