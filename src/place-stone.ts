import type { Seat } from "./find-seat.ts";
import {
  colorToMove,
  nextMoveNumber,
  type Placement,
  type Point,
} from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

export async function placeStone(
  games: GameStore,
  { game, color }: Seat,
  moveNumber: number,
  point: Point,
): Promise<Placement> {
  if (moveNumber !== nextMoveNumber(game)) {
    throw new GameplayProblem("stale-move-number");
  }
  if (color !== colorToMove(game)) throw new GameplayProblem("not-your-turn");

  const placement: Placement = { type: "placement", moveNumber, color, point };
  const recorded = await games.recordIfNext(game.gameId, placement);
  if (!recorded) throw new GameplayProblem("stale-move-number");
  return placement;
}
