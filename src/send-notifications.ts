import type { Engine } from "@pstephenwille/go-game-engine";
import type { DynamoDBStreamEvent } from "aws-lambda";
import { readGameChange } from "./game-change.ts";
import type { StoredGame } from "./game-store.ts";
import type { NotifyPlayer } from "./notify-player.ts";
import { settleAll } from "./settle-all.ts";

export function createNotificationSender(
  notifyPlayer: NotifyPlayer,
  engine: Engine,
) {
  /** The Player whose Turn is next, even when the last Move ended the Game. */
  function waitingPlayer(game: StoredGame) {
    return engine.colorToMove(game) === "black"
      ? {
          playerId: game.blackPlayerId,
          opponentPlayerName: game.whitePlayerName,
        }
      : {
          playerId: game.whitePlayerId,
          opponentPlayerName: game.blackPlayerName,
        };
  }

  async function notifyAbout(game: StoredGame): Promise<void> {
    const { playerId, opponentPlayerName } = waitingPlayer(game);
    await notifyPlayer(playerId, {
      type: "Notification",
      gameId: game.gameId,
      reason: engine.gameEnd(game) ? "game-ended" : "your-turn",
      opponentPlayerName,
    });
  }

  return async ({ Records }: DynamoDBStreamEvent): Promise<void> => {
    const changes = Records.map(readGameChange).filter(
      (change) => change !== undefined,
    );
    await settleAll(
      changes
        .filter(({ isNewGame, newMoves }) => isNewGame || newMoves.length > 0)
        .map(({ game }) => notifyAbout(game)),
    );
  };
}
