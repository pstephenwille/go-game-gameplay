# Design

## Context

Games are stored by id. A Player is in a Game as Black or as White.

## Decisions

**Answer `GET /games` with each of the caller's Game Records and its `lastPlayedAt`.** Only Moves are stored (ADR 0003), so the site works out where each Game stands with the engine, as it does on a Game's page.

**Find them with one index for each Color's Player.** DynamoDB adds existing Games to a new index by itself, so nothing needs migrating.

**Store `lastPlayedAt` with the Game, and replace it with each Move.** It cannot be worked out from the Moves, so ADR 0003 allows storing it. It stays out of the Game Record, whose contract does not change.

**Date the one existing Game by hand.** Of the Games stored before this, only one belongs to an account that still exists. Its date comes from the service's logs, or is the release day if they no longer have it. The rest belonged to deleted test accounts, and no one can read them.

**Say nothing about order.** The site puts the Games in order.

## Risks / Trade-offs

- [A Player with hundreds of Games gets a large reply] → accepted while Players are few; it can be split later.
- [An index lags by a moment, so a Move may be missing from the list] → accepted; a Game's own page reads the table itself.
