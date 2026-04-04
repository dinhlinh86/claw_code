# ROADMAP

This document is the public roadmap for `claw_code`.

It describes what has already been completed in V1, V2, and V3, and what is planned for V4 and V5.

## Direction

`claw_code` is evolving along two tracks:

- **Core / runtime / bridge** — learning from `ultraworkers/claw-code`
- **Surface / UX / workflow** — learning from `oh-my-claudecode`

The long-term goal is not to blindly copy both projects, but to absorb the most useful parts and eventually shape a version that fits OpenClaw natively.

## V1 — Initial OpenClaw plugin baseline

Completed in V1:

- established the first OpenClaw-native `claw_code` plugin shell
- exposed a unified `claw_code` entrypoint plus compatibility sub-tools
- added the first bridge into the staged `claw-code` Python workspace
- enabled early inventory/report actions such as summary-style inspection, routing, and bootstrap-style reporting
- proved the basic install/config/plugin path inside OpenClaw

## V2 — Stable integration-first release

Completed in V2:

- pinned the OpenClaw dependency for more predictable installs
- added `clawCodeRoot` integration config
- hardened file-system access inside `workspaceRoot`
- disabled bash by default behind `allowBash=true`
- added automated tests for path sandboxing, read/edit behavior, and bridge actions
- published `v2.0.0`

V2 was about making the plugin safe and usable enough to act as a real OpenClaw integration instead of just an experiment.

## V3 — Copy the core, study the surface

Completed in V3:

### Core / runtime / bridge
- copied a deeper bridge layer from the mirrored `claw-code` workspace
- added deeper runtime/session actions:
  - `turn-loop`
  - `load-session`
  - `exec-command`
  - `exec-tool`
- added additional core/report actions:
  - `setup-report`
  - `command-graph`
  - `tool-pool`
  - `bootstrap-graph`
  - `parity-audit`
  - `flush-transcript`
- expanded the test suite to cover the deeper bridge surface

### Surface / UX / workflow
- studied user-facing patterns from `oh-my-claudecode`
- reorganized docs into:
  - `everyday usage`
  - `debug usage`
  - `maintainer usage`
- clarified the everyday surface around:
  - `summary`
  - `route`
  - `bootstrap`
  - `review`
  - `search`
- kept compatibility while starting to distinguish debug-only actions from normal daily usage

V3 was the milestone where the project stopped being just a thin adapter and became a more serious OpenClaw-facing bridge.

## V4 — Copy the advanced core and advanced surface

Planned focus for V4:

### Core / runtime / bridge
- stabilize runtime drift issues on real OpenClaw runs
- deepen integration with runtime/session internals such as:
  - execution registry
  - runtime session flow
  - session store
  - permissions
  - transcript/history/artifact lifecycle
- improve cache/index behavior and runtime observability
- evaluate and copy the more advanced remote/network-oriented pieces from the upstream project where they make sense

### Surface / UX / workflow
- refine the canonical surface for everyday vs debug vs maintainer usage
- copy more advanced workflow ideas from `oh-my-claudecode` where they fit cleanly
- improve quick start, doctor/update flow, migration guidance, and overall usability
- keep compatibility while reducing learning friction

## V5 — Build for OpenClaw-specific needs

Planned focus for V5:

- stop just copying and start making deliberate OpenClaw-native choices
- decide which parts should remain bridges and which parts should become native implementations
- integrate more tightly with OpenClaw session, subagent, gateway, and chat-surface behavior
- shape a workflow that fits real OpenClaw use instead of mirroring other tools forever
- turn the project into a cleaner product for OpenClaw users

## Principles

- prefer learning from working systems before inventing new layers
- keep compatibility where possible
- separate everyday usage from debug/maintainer complexity
- do not expose internal planning documents as public product docs
- move from copying -> understanding -> OpenClaw-native design
