# Claw Code V4 Release Notes

## Version
- `4.0.0`

## Summary
This V4 package is the Phase 4 implementation of `claw_code`, evolved from the `v3.0.0` line into a more modular OpenClaw-native bridge plugin.

## Included in V4

### Part 1 — Standardization
- modularized source layout instead of a single monolithic `src/index.ts`
- workspace path hardening with symlink escape checks
- file read guards with size limit and binary detection
- bridge contract probe and health reporting
- isolated OpenClaw verification workflow

### Part 2 — High-ROI daily surface
- `doctor`
- `overview`
- `capabilities`
- `search`
- `review`
- `sessions`
- `show-session`
- `latest-session`
- `verify`
- `visualize`

## Compatibility tools retained
- `claw_code`
- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

## Verification status
- project test suite passes locally
- plugin install/inspect/doctor verified with isolated OpenClaw home

## Notes
- this release intentionally prioritizes high-value daily/project workflow features
- deeper enforcement and limitation-focused expansion were intentionally deferred
