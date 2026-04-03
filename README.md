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

## What it does

This plugin gives OpenClaw a coding/file-ops tool surface backed by the staged Python workspace from:

- <https://github.com/ultraworkers/claw-code>

It is designed so users can mostly say "use `claw_code`" instead of remembering many separate tools.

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
          "pythonPath": "python3",
          "enableAllTools": false
        }
      }
    }
  }
}
```

Notes:

- `workspaceRoot` is the default working directory for relative paths.
- If omitted, the plugin defaults to `~/.openclaw/workspace`.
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
  --message 'Use tool claw_code. First action=ls path=/tmp. Then action=bash command="printf ok". Return only LS_OK=yes/no and BASH=<output>.' \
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
