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

The unified `claw_code` tool currently accepts:

### Everyday actions
- `action=summary`
- `action=route`
- `action=bootstrap`
- `action=read`
- `action=grep`
- `action=ls`
- `action=edit`

### Runtime / deep bridge actions
- `action=manifest`
- `action=setup-report`
- `action=command-graph`
- `action=tool-pool`
- `action=bootstrap-graph`
- `action=parity-audit`
- `action=flush-transcript`
- `action=turn-loop`
- `action=load-session`
- `action=exec-command`
- `action=exec-tool`

### Debug / maintainer actions
- `action=commands`
- `action=tools`
- `action=show-command`
- `action=show-tool`
- `action=glob`
- `action=bash`

## What it does

Public roadmap: see [`ROADMAP.md`](./ROADMAP.md).

This plugin gives OpenClaw a coding/file-ops tool surface backed by the staged Python workspace from:

- <https://github.com/ultraworkers/claw-code>

It is designed so users can mostly say "use `claw_code`" instead of remembering many separate tools.

Canonical idea for V3:
- `claw_code` is the main surface
- everyday usage should stay small and easy to remember
- debug/maintainer actions remain available, but are not the default learning path for normal users

## Integration status

Current architecture is intentionally hybrid:

- **Bridged into the staged `claw-code` Python workspace** via `python -m src.main ...`:
  - `summary`
  - `manifest`
  - `setup-report`
  - `command-graph`
  - `tool-pool`
  - `bootstrap-graph`
  - `parity-audit`
  - `flush-transcript`
  - `commands`
  - `tools`
  - `route`
  - `bootstrap`
  - `turn-loop`
  - `load-session`
  - `exec-command`
  - `exec-tool`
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

The plugin itself only requires **this repository**.
You do **not** need to clone the upstream `ultraworkers/claw-code` repository specifically.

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

## Docker note

Yes — this plugin can run in Docker **if** the container has:

- Node.js 22+
- Python 3.10+
- OpenClaw
- a writable `workspaceRoot` volume
- a compatible `clawCodeRoot` mounted into the container if you want deep bridge actions

Recommended Docker pattern:

- mount your OpenClaw workspace into the container
- mount a compatible claw-code workspace that **you control** into the container
- point `clawCodeRoot` at that mounted path

So the answer is:
- **plugin install in Docker:** yes
- **deep bridge actions in Docker:** also yes, as long as the compatible workspace is mounted and Python is available
- **need to clone the upstream repo directly:** no

## Usage

### Everyday usage (recommended)

This is the normal learning path for users.

```text
Use claw_code with action=summary
Use claw_code with action=route prompt="review auth tool routing" limit=3
Use claw_code with action=bootstrap prompt="review auth tool routing" limit=3
Use claw_code with action=read path=README.md
Use claw_code with action=grep pattern="McpAuthTool" path=.
```

Think of the core everyday actions like this:
- `summary` = nhìn tổng quan repo/workspace
- `route` = xem prompt này nên được map đi đâu
- `bootstrap` = dựng report kiểu runtime bắt đầu xử lý
- `review` = intent hằng ngày; hiện map qua `route` + `bootstrap` + `read/grep`
- `search` = intent hằng ngày; hiện map qua `grep` + `ls` + `read`
- `read` / `grep` / `ls` / `edit` = file-ops hằng ngày

### Debug usage

These are useful when inspecting the mirrored inventory or validating bridge behavior, but they are not the first surface normal users should learn.

```text
Use claw_code with action=commands limit=10
Use claw_code with action=tools limit=10
Use claw_code with action=show-command name="advisor"
Use claw_code with action=show-tool name="McpAuthTool"
Use claw_code with action=command-graph
Use claw_code with action=tool-pool
Use claw_code with action=parity-audit
```

### Maintainer usage

These are mainly for plugin maintainers, deep bridge validation, or controlled runtime experiments.

```text
Use claw_code with action=turn-loop prompt="review auth tool routing" limit=2 max_turns=2
Use claw_code with action=exec-command name="advisor" prompt="review auth tool routing"
Use claw_code with action=exec-tool name="McpAuthTool" payload="review auth tool routing"
Use claw_code with action=flush-transcript prompt="review auth tool routing"
Use claw_code with action=load-session session_id="..."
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

#### `action=setup-report`

Render the staged setup/prefetch report from the mirrored Python workspace.

#### `action=command-graph`

Show the mirrored command graph summary.

#### `action=tool-pool`

Show the assembled mirrored tool pool.

#### `action=bootstrap-graph`

Show the mirrored bootstrap/runtime graph stages.

#### `action=parity-audit`

Run the mirrored parity audit against the local archive snapshot when available.

#### `action=flush-transcript`

Fields:

- `prompt` required

Note:

- maintainer usage; persists a temporary mirrored session transcript

#### `action=turn-loop`

Fields:

- `prompt` required
- `limit` optional
- `max_turns` optional
- `structured_output` optional

Note:

- maintainer usage; useful for deeper runtime-loop inspection

#### `action=load-session`

Fields:

- `session_id` required

Note:

- maintainer usage; loads a previously persisted mirrored session

#### `action=exec-command`

Fields:

- `name` required
- `prompt` required

Note:

- maintainer usage; executes a mirrored command shim by exact name

#### `action=exec-tool`

Fields:

- `name` required
- `payload` required

Note:

- maintainer usage; executes a mirrored tool shim by exact name

#### `action=commands`

Fields:

- `limit` optional
- `query` optional
- `no_plugin_commands` optional
- `no_skill_commands` optional

Note:

- debug / maintainer usage; not the recommended first surface for normal users

#### `action=tools`

Fields:

- `limit` optional
- `query` optional
- `simple_mode` optional
- `no_mcp` optional

Note:

- debug / maintainer usage; use this when you want to inspect mirrored tool inventory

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

Note:

- debug / maintainer usage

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

## Release note — v3.0.0

- Completed the V3 milestone: copy the core bridge from `ultraworkers/claw-code` and learn the user-facing surface from `oh-my-claudecode`.
- Added deeper bridge actions for runtime/session work: `turn-loop`, `load-session`, `exec-command`, `exec-tool`.
- Added six more mirrored core actions: `setup-report`, `command-graph`, `tool-pool`, `bootstrap-graph`, `parity-audit`, `flush-transcript`.
- Reshaped documentation into `everyday usage`, `debug usage`, and `maintainer usage` while keeping compatibility with existing actions.
- Test suite currently passes 18/18.

## Prompt for another OpenClaw to install or update this plugin

Use this prompt with another OpenClaw agent:

```text
Update or install the OpenClaw plugin `claw-code` from https://github.com/dinhlinh86/claw_code to version `v3.0.0`.

Requirements:
- stage `ultraworkers/claw-code` locally if it is missing
- use `allowBash=false`
- keep file operations inside the configured workspace root

Do these steps:
1. Clone or update `dinhlinh86/claw_code`
2. Checkout tag `v3.0.0`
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
   - smoke tests using `claw_code action=summary`, `action=route`, and `action=bootstrap`

Return a concise report with:
- installed version
- plugin path
- configured `clawCodeRoot`
- smoke test result
- anything still broken
```
