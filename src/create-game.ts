import type { EventBridgeEvent, SQSEvent } from "aws-lambda";
import type { GameStarted, PlayerNames } from "./game.ts";
import type { GameStore } from "./game-store.ts";

/** The contracts tell the Players that a Game is called off from then on (domain ADR 0021). */
const START_LIMIT_MILLISECONDS = 20 * 60 * 60 * 1000;

export type SetAsideFailedStart = (gameStart: string) => Promise<void>;

function playerNamesIn({
  blackPlayerName,
  whitePlayerName,
}: GameStarted): PlayerNames {
  return {
    ...(blackPlayerName && { blackPlayerName }),
    ...(whitePlayerName && { whitePlayerName }),
  };
}

export function createGameStartHandler(
  games: GameStore,
  setAsideFailedStart: SetAsideFailedStart,
  now: () => Date = () => new Date(),
) {
  function isTooLate({ startedAt }: GameStarted): boolean {
    return now().getTime() - Date.parse(startedAt) >= START_LIMIT_MILLISECONDS;
  }

  async function createGame(gameStarted: GameStarted): Promise<void> {
    const { gameId, blackPlayerId, whitePlayerId, boardSize, startedAt } =
      gameStarted;
    await games.addIfNew(
      { gameId, blackPlayerId, whitePlayerId, boardSize, startedAt, moves: [] },
      playerNamesIn(gameStarted),
    );
  }

  return async ({ Records }: SQSEvent): Promise<void> => {
    for (const { body } of Records) {
      const {
        detail: gameStarted,
      }: EventBridgeEvent<"GameStarted", GameStarted> = JSON.parse(body);
      if (!isTooLate(gameStarted)) {
        await createGame(gameStarted);
      } else if (!(await games.find(gameStarted.gameId))) {
        await setAsideFailedStart(body);
      }
    }
  };
}
