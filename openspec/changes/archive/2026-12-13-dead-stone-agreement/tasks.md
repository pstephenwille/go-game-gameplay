# Tasks

## 1. Service

- [x] 1.1 Upgrade to domain 0.15.0 and engine 0.6.0. Verify: `pnpm check` shows that `checkPlacement` is gone.
- [x] 1.2 Record Dead Stone Proposals, Acceptances and Disputes through one `makeMove` that asks the engine's `checkMove`. Verify: `test/dead-stone-agreement.test.ts`, with every response checked against the contract.
- [x] 1.3 Make two Passes end the Game only after a Dispute. Verify: the updated Pass and Placement tests.
- [x] 1.4 Announce the three new events. Verify: the announce-moves tests and the AsyncAPI schema check.
- [x] 1.5 Send Notifications for the new Moves. Verify: the send-notifications tests.

## 2. Release

- [x] 2.1 Ship go-game-fe's two-player test ending by Resignation first.
- [x] 2.2 Check dev for stored Games. It had none, because the tests delete theirs, so nothing needed purging. Connections don't depend on the rules.
- [ ] 2.3 Merge once CI passes. Verify: the deploy, the deployed tests and the two-player test succeed.
