# Tasks

Each behavior is built test first.

## 1. Contract and key

- [ ] 1.1 In `go-game-domain`, add the term and requests and publish 0.9.0
- [ ] 1.2 Upgrade to 0.9.0 here; the existing tests pass
- [ ] 1.3 Write the script that makes the signing key; the owner runs it

## 2. Turning Alerts on and off

- [ ] 2.1 Save and remove a browser's address; tests cover each scenario

## 3. Sending Alerts

- [ ] 3.1 Choose who gets which Alert; tests cover each scenario
- [ ] 3.2 Forget addresses that have stopped working; tests cover each scenario

## 4. Deploy

- [ ] 4.1 Add the table, function and key; a deployed test turns Alerts on and off and leaves nothing behind
- [ ] 4.2 Run `pnpm check` and `pnpm test`; both pass

## Workflow follow-up

- Each pull request gets its own ticket, closed when merged.
- Merge, and confirm the deployed tests pass.
