import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import { colorToMove, nextMoveNumber, type Placement } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";
import type { PlacementRequest } from "./placement-request.ts";

export async function placeStone(
  games: GameStore,
  engine: Engine,
  { game, color }: Seat,
  { moveNumber, point }: PlacementRequest,
): Promise<Placement> {
  if (moveNumber !== nextMoveNumber(game)) {
    throw new GameplayProblem("stale-move-number");
  }
  if (color !== colorToMove(game)) throw new GameplayProblem("not-your-turn");
  const illegality = engine.checkPlacement(game, point);
  if (illegality) throw new GameplayProblem(illegality);

  const placement: Placement = { type: "placement", moveNumber, color, point };
  const recorded = await games.recordIfNext(game.gameId, placement);
  if (!recorded) throw new GameplayProblem("stale-move-number");
  return placement;
}
