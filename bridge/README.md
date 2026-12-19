# Claw Code bridge runtime

This directory is the compatible Python bridge required by the `claw-code` OpenClaw plugin for deep bridge actions.

Configure OpenClaw with `clawCodeRoot` pointing to this directory. The bridge requires Python 3 and is dependency-free.

Example:

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "enabled": true,
        "config": {
          "workspaceRoot": "/home/USER/.openclaw/workspace",
          "clawCodeRoot": "/path/to/claw_code/bridge",
          "pythonPath": "python3",
          "allowBash": false
        }
      }
    }
  }
}
```

Verify after installation:

```text
claw_code(action=doctor)
claw_code(action=overview)
```
