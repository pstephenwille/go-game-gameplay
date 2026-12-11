# Proposal

## Why

Gameplay must accept and reject Placements by the same rules the site shows, which now include Captures and Self-Capture. Tracked as go-game-domain#16.

## What Changes

- Upgrade to the engine that knows both rules.
- A Placement that would be a Self-Capture is rejected as `self-capture`.
- A Placement on a captured Stone's Point is accepted.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `placements`: the two rules above

## Impact

- `go-game-engine` 0.2.0 and the `go-game-domain` version with `self-capture`. Nothing stored changes.
