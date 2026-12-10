import type { ConnectionStore } from "./connection-store.ts";
import { findSeat } from "./find-seat.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

export interface ConnectEvent {
  queryStringParameters?: { gameId?: string };
  requestContext: {
    connectionId: string;
    authorizer: { playerId: string };
  };
}

export function createConnectHandler(
  games: GameStore,
  connections: ConnectionStore,
) {
  return async ({ queryStringParameters, requestContext }: ConnectEvent) => {
    const { connectionId, authorizer } = requestContext;
    try {
      const gameId = queryStringParameters?.gameId;
      if (!gameId) throw new GameplayProblem("game-not-found");
      await findSeat(games, gameId, authorizer.playerId);
      await connections.add(gameId, connectionId);
      return { statusCode: 200 };
    } catch (error) {
      if (!(error instanceof GameplayProblem)) throw error;
      return { statusCode: error.status };
    }
  };
}
