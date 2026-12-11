# Proposal

## Why

Players need to pass and resign so that a Game can end. Tracked as go-game-domain#18.

## What Changes

- A Player can pass or resign on their turn. Both Players are told live.
- Once a Game has ended, every Move is rejected as `game-ended`.

Out of scope: scoring (go-game-domain#19).

## Capabilities

### New Capabilities

- `passing-and-resignation`: accepts and records Passes and Resignations

### Modified Capabilities

- `placements`: rejected once the Game has ended
- `live-updates`: announces Passes and Resignations

## Impact

- `go-game-engine` 0.4.0 and `go-game-domain` 0.6.0. Stored Games stay valid, and the infrastructure does not change.
