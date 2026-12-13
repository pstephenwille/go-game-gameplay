import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import { colorToMove, type Move, nextMoveNumber } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

/** Whose turn and which move number are Gameplay's to judge; the rules are the engine's. */
export async function makeMove(
  games: GameStore,
  engine: Engine,
  { game, color }: Seat,
  move: Move,
): Promise<Move> {
  if (move.moveNumber !== nextMoveNumber(game)) {
    throw new GameplayProblem("stale-move-number");
  }
  if (engine.gameEnd(game)) throw new GameplayProblem("game-ended");
  if (color !== colorToMove(game)) throw new GameplayProblem("not-your-turn");
  const problem = engine.checkMove(game, move);
  if (problem) throw new GameplayProblem(problem);

  const recorded = await games.recordIfNext(game.gameId, move);
  if (!recorded) throw new GameplayProblem("stale-move-number");
  return move;
}
