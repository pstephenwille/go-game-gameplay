import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import {
  colorToMove,
  type GameRecord,
  type Move,
  nextMoveNumber,
} from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

export function checkMayMove(
  engine: Engine,
  { game, color }: Seat,
  moveNumber: number,
): void {
  if (moveNumber !== nextMoveNumber(game)) {
    throw new GameplayProblem("stale-move-number");
  }
  if (engine.gameEnd(game)) throw new GameplayProblem("game-ended");
  if (color !== colorToMove(game)) throw new GameplayProblem("not-your-turn");
}

export async function recordMove(
  games: GameStore,
  game: GameRecord,
  move: Move,
): Promise<void> {
  const recorded = await games.recordIfNext(game.gameId, move);
  if (!recorded) throw new GameplayProblem("stale-move-number");
}
