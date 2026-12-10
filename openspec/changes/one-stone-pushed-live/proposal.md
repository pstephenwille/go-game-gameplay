# Proposal

## Why

A Challenge now starts a Game, but nothing plays it. This change builds the Gameplay side of the walking skeleton: create the Game, accept a Stone, and show it to the other Player live. It also tests the skeleton's riskiest choice, running the Rust engine in Lambda.

## What Changes

- Create a Game when Players announces that one has started.
- Serve the Gameplay contract's two requests: read a Game Record and place a Stone.
- Check each Placement with the rules engine before recording it.
- Push each recorded Stone to both Players over a WebSocket.
- Measure how long the engine takes to load in Lambda, and how many Moves per second the service handles.
- Deploy to the shared `dev` stage on merge.
- **BREAKING**: remove the Fastify and Serverless sample code this repo started from. Nothing uses it.

## Capabilities

### New Capabilities

- `games`: creating a Game when it starts, and reading its Game Record.
- `placements`: deciding whether a Placement is accepted, and recording it.
- `live-updates`: telling connected Players about each Stone as it is placed.

### Modified Capabilities

None.

## Impact

- `go-game-gameplay`: all code, infrastructure, tests, CI and deploy are replaced.
- `go-game-domain`: a non-breaking 0.3.1 that documents how a client connects to the WebSocket.
- `go-game-players`: publishes its test client's id, so this repo's deployed test can sign in Players.
- `go-game-fe` (slice 7) will use the API and the WebSocket. It does not change now.
- AWS: a new deploy role, which the user creates. The old `go-game-services-dev` stack is left alone.
