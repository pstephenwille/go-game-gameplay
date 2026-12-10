import { type Color, colorOf, type GameRecord } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

export interface Seat {
  game: GameRecord;
  color: Color;
}

export async function findSeat(
  games: GameStore,
  gameId: string,
  playerId: string,
): Promise<Seat> {
  const game = await games.find(gameId);
  if (!game) throw new GameplayProblem("game-not-found");
  const color = colorOf(game, playerId);
  if (!color) throw new GameplayProblem("not-your-game");
  return { game, color };
}
