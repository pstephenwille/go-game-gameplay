# Tasks

Each behavior is built test-first: one failing test, then the code that passes it.

## 1. Setup

- [x] 1.1 Publish domain 0.3.1 with the WebSocket connection details; verify it installs here
- [x] 1.2 Publish Players' test client id; verify the parameter can be read after its deploy
- [x] 1.3 Replace the sample code with a scaffold like `go-game-players`, with CLAUDE.md and CI; verify CI passes

## 2. Games and Placements

- [x] 2.1 Create a Game from a `GameStarted` event; verify a test for the "Game started" and "Event delivered twice" scenarios
- [x] 2.2 Read a Game Record; verify a test for each scenario under "Read a Game Record" and for a token without a Player id
- [x] 2.3 Record a Placement, with turns and move numbers; verify a test for each scenario under "Record a legal Placement", "Alternate turns" and "Record each Move once"
- [x] 2.4 Check Placements with the engine and the contract; verify a test for each remaining `placements` scenario

## 3. Live updates

- [x] 3.1 Verify tokens and store connections; verify a test for each scenario under "Connect to a Game"
- [x] 3.2 Push each new Placement to its Game's connections; verify a test for each scenario under "Announce each Stone" and "Tolerate closed connections"

## 4. Deploy

- [x] 4.1 Define the infrastructure in SST; verify the typecheck passes
- [x] 4.2 Write the deploy role's policy files and script; verify the user has created the role
- [x] 4.3 Deploy to `dev` on merge to `master`; verify the workflow succeeds
- [x] 4.4 Run the deployed test after each deploy; verify both Players receive Black's Stone, bad tokens are refused and the addresses are published
- [x] 4.5 Measure engine load time and Moves per second; verify the results are in `docs/measurements.md`

## Workflow follow-up

- Link this change from go-game-gameplay issue #1, and close the issue after 4.5.
- Archive the change.
