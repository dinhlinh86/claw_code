# claw_test Usage

## Daily entrypoints

Start with one of these actions:

- `doctor` — preflight check and recommendations
- `overview` — quick picture of workspace, bridge, and next actions
- `capabilities` — show what the plugin and bridge can currently do
- `search` — find files, content, bridge commands, and tools quickly
- `review` — start a technical review flow from a prompt
- `sessions` / `latest-session` — inspect stored bridge sessions

## Examples

```text
Use claw_code with action=doctor
Use claw_code with action=overview
Use claw_code with action=capabilities
Use claw_code with action=search query="auth"
Use claw_code with action=review prompt="review auth tool routing"
Use claw_code with action=sessions
Use claw_code with action=latest-session
Use claw_code with action=show-session session_id="abcd1234"
```

## Workspace actions

```text
Use claw_code with action=read path=README.md
Use claw_code with action=grep pattern="McpAuthTool" path=.
Use claw_code with action=ls path=.
Use claw_code with action=edit path=README.md old_string="foo" new_string="bar"
```

## Deep bridge actions

```text
Use claw_code with action=summary
Use claw_code with action=commands
Use claw_code with action=tools
Use claw_code with action=route prompt="review auth tool routing" limit=3
Use claw_code with action=bootstrap prompt="review auth tool routing" limit=3
```

## Maintainer helpers

```text
Use claw_code with action=verify
Use claw_code with action=visualize
Use claw_code with action=show-command name="summary"
Use claw_code with action=show-tool name="McpAuthTool"
```
