# Measurements

Taken on `dev` with the Measure workflow, which fills the Boards of 20 Games at once. In each Game, the next Move waits until the last Stone has reached the opponent.

## 2026-12-10

[Run 48532540999](https://github.com/pstephenwille/go-game-gameplay/actions/runs/48532540999), 1,620 Moves from a GitHub runner, with 1,024 MB functions.

| Measure                                               | Result                                |
| ----------------------------------------------------- | ------------------------------------- |
| Moves per second                                      | 64                                    |
| Response to a Placement                               | median 96 ms, 95th percentile 145 ms  |
| From sending a Placement to the opponent receiving it | median 255 ms, 95th percentile 399 ms |
| Loading the WebAssembly engine                        | 5 to 22 ms, over 9 cold starts        |
| Whole cold start before the request                   | 389 to 627 ms, over 9 cold starts     |

- **The engine adds little to a cold start.** It accounts for about 4% or less of the whole.
- **64 Moves per second is not the limit.** Each Game waits for its own Stones to arrive, so 20 Games can't go much faster. Finding the limit needs more Games.
