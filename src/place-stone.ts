import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import type { Placement } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";
import { checkMayMove, recordMove } from "./make-move.ts";
import type { PlacementRequest } from "./move-request.ts";

export async function placeStone(
  games: GameStore,
  engine: Engine,
  seat: Seat,
  { moveNumber, point }: PlacementRequest,
): Promise<Placement> {
  const { game, color } = seat;
  checkMayMove(engine, seat, moveNumber);
  const illegality = engine.checkPlacement(game, point);
  if (illegality) throw new GameplayProblem(illegality);

  const placement: Placement = { type: "placement", moveNumber, color, point };
  await recordMove(games, game, placement);
  return placement;
}
