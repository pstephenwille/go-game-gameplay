import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import type { Pass, Resignation } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { checkMayMove, recordMove } from "./make-move.ts";
import type { NextMoveRequest } from "./move-request.ts";

export async function passOrResign(
  games: GameStore,
  engine: Engine,
  seat: Seat,
  type: "pass" | "resignation",
  { moveNumber }: NextMoveRequest,
): Promise<Pass | Resignation> {
  checkMayMove(engine, seat, moveNumber);
  const move = { type, moveNumber, color: seat.color };
  await recordMove(games, seat.game, move);
  return move;
}
