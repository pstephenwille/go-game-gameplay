# Proposal

## Why

A Player whose Game is closed isn't told when it is their turn. Tracked as go-game-domain#24.

## What Changes

- A Player can turn Alerts on and off for a browser.
- Gameplay sends an Alert to a Player's browsers when it becomes their turn, or when the other Player's Move ends the Game.

Out of scope: email, and iPhones.

## Capabilities

### New Capabilities

- `alerts`: telling Players about their Games when the site is closed

### Modified Capabilities

None.

## Impact

- `go-game-domain` 0.9.0: the term Alert and two requests. Existing requests do not change.
- A new table, a new function on the `Games` table's stream, and the `web-push` package.
- A signing key, made once by a script that the owner runs.
