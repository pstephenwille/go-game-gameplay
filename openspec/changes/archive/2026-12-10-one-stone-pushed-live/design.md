# Design

## Context

See proposal.md for motivation. ADR 0003 in `go-game-domain` makes the Game Record the source of truth and the server's engine the final word. ADR 0005 forbids calling Players during play. `go-game-players` publishes its event bus and user pool as SSM parameters, and its tokens carry a `playerId` claim.

## Goals / Non-Goals

**Goals:**

- A Stone is recorded exactly once, then reaches both Players in order.
- Real numbers for the engine's load time and the service's throughput.

**Non-Goals:**

- Captures, Pass, Resignation and scoring. The engine does not have them yet.
- Reconnecting and keeping idle connections alive, which belong in slice 7.
- Removing the old `go-game-services-dev` stack.

## Decisions

### One table item per Game, holding its Game Record

Recording a Placement appends to the item's Moves only if their number is still what the request expected. DynamoDB decides the winner when requests race, and the losers get `stale-move-number`. The number of Moves also gives whose turn it is.

Checks run in this order: Game exists, caller plays in it, move number, turn, engine.

### The Game start subscription

A rule on Players' event bus invokes a function that creates the Game if it isn't there already. If the function keeps failing, the event goes to a queue, kept for 14 days.

### Stones are pushed from the table's stream

A function reads the Games table's stream and sends each new Placement to the Game's connections. The stream keeps Moves in order and retries if a push fails, so a crash after saving can't leave White waiting. Retries stop after a minute, because the Game Record has every Stone.

Alternative rejected: pushing inside the request. It is a little quicker, but a crash between saving and pushing would lose the push.

### One WebSocket connection per Game

The client connects with `gameId` and `token` in the query string, since browsers can't send headers with a WebSocket. A Lambda authorizer verifies the token, then the connect function checks that the Player is in the Game and stores the connection.

A client connects first and reads the Game Record second, so no Stone falls between the two.

Connections are not deleted when they close. They expire after two hours, API Gateway's longest connection. Deleting on a failed push would be wrong for a connection still opening, which fails the same way.

### The engine runs beside the bundled code

The engine package is installed into the function's package instead of being bundled, because its loader reads the WebAssembly file from its own folder. It loads once per container.

### Measuring

A workflow started by hand plays 20 Games at once on `dev` and reports Moves per second, response times, push delay, and how long the engine took to load. The results go in `docs/measurements.md`. It is not a deploy gate.

### Changes in other repos

- Domain 0.3.1 documents the query string and the connect-then-read order.
- Players publishes `test-client-id` beside its other parameters. Only someone with AWS credentials can sign in through that client.

### How it is tested

- **Integration:** the HTTP app and each function against DynamoDB Local, with the real engine, and responses and events checked against the contract.
- **Deployed:** after each deploy, two temporary accounts start a Game through a real Challenge, both connect, Black places a Stone, and both receive it.

### Tooling

As in `go-game-players`: SST 4, Hono 4, Node 24, Biome, TypeScript and Vitest. Tokens are verified with AWS's `aws-jwt-verify`. Placement requests are validated with Ajv against the contract's Point schema.

## Risks / Trade-offs

- [The WebAssembly file may not reach Lambda] → The deployed test places a Stone, which fails without it.
- [A token in a query string can end up in logs] → Access logs leave the query string out. Tokens expire within an hour.
- [API Gateway closes connections after 10 idle minutes] → Slice 7 reconnects. Until then, only tests connect.
- [A broken Players deploy fails this repo's deployed test] → Accepted: it proves that the two work together. It asserts only on Gameplay's behavior.
- [Captured Stones would still count as occupied] → Known until captures are added to the engine.

## Migration Plan

1. Merge the domain and Players changes first.
2. The user creates a deploy role with a script in this repo.
3. Merging to `master` deploys.

To roll back, revert the commit and merge. The tables are kept if the app is removed.
