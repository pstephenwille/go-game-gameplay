import type { EventBridgeEvent } from "aws-lambda";
import type { GameStarted } from "./game.ts";
import type { GameStore } from "./game-store.ts";

export function createGameStartHandler(games: GameStore) {
  return async ({
    detail,
  }: EventBridgeEvent<"GameStarted", GameStarted>): Promise<void> => {
    const { gameId, blackPlayerId, whitePlayerId, boardSize, startedAt } =
      detail;
    await games.addIfNew({
      gameId,
      blackPlayerId,
      whitePlayerId,
      boardSize,
      startedAt,
      moves: [],
    });
  };
}
