# Proposal

## Why

A Game can be reached only by its link, so closing the tab loses it. Tracked as go-game-domain#20.

## What Changes

- A Player can read all of their Games at once, finished or not, including those already stored.
- Each comes with when it was last played: the time of its latest Move, or of its start.

Out of scope: reading the Games in parts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `games`: reading all of a Player's Games

## Impact

- Two indexes on the `Games` table, one for each Color's Player. The deploy role already allows them.
- `go-game-domain` 0.8.0, which adds the request to the Gameplay contract. Existing requests do not change.
