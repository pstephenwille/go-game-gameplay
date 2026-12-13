# Proposal

## Why

Domain 0.15.0 (ADR 0007) adds the AGA dead-stone agreement, and engine 0.6.0 enforces it. Gameplay must take the three new Moves, announce them and send Notifications for them. Issue go-game-domain#68, part of #8.

## What Changes

- New endpoints `/dead-stone-proposals`, `/acceptances` and `/disputes`. Their Moves are recorded like any other: the move-number and turn checks come first, and the engine judges the rules.
- **BREAKING**: two Passes end a Game only after a Dispute. Before that, they make a Dead Stone Proposal due, and other Moves are rejected with the new problem codes.
- New events `DeadStonesProposed`, `ProposalAccepted` and `ProposalDisputed`.
- Notifications: a proposal tells White it's their turn, a Dispute tells Black, and an Acceptance tells Black the Game has ended.
- Every endpoint now records its Move through the engine's `checkMove`, which replaces `checkPlacement`. Upgrades to domain 0.15.0 and engine 0.6.0.

## Capabilities

### New Capabilities

- `dead-stone-agreement`: recording Dead Stone Proposals, Acceptances and Disputes.

### Modified Capabilities

- `passing-and-resignation`: two Passes no longer end the Game before a Dispute.
- `notifications`: Notifications for the new Moves.
- `live-updates`: events for the new Moves.

## Impact

- `src/app.ts`, `make-move.ts` (which replaces `place-stone.ts` and `pass-or-resign.ts`), `move-request.ts`, `gameplay-problem.ts`, `announce-moves.ts` and `game.ts`.
- Games stored on dev that ended on two Passes would reload as waiting for a proposal. Dev had none.
- go-game-fe's two-player test ends by passing. It was changed to end by Resignation first (go-game-fe#26), or this deploy's last step would fail.
