# Proposal

## Why

Gameplay must reject Placements by the same rules the site shows, which now include Situational Superko. Tracked as go-game-domain#17.

## What Changes

- Upgrade to the engine that knows the rule.
- A Placement that breaks it is rejected as `situational-superko`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `placements`: the rule above

## Impact

- `go-game-engine` 0.3.0 and `go-game-domain` 0.5.0. Nothing stored changes.
