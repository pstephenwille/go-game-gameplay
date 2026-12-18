import type { Engine } from "@pstephenwille/go-game-engine";
import type { DynamoDBStreamEvent } from "aws-lambda";
import type { GameRecord } from "./game.ts";
import { readGameChange } from "./game-change.ts";
import type { NotificationSubscriptionStore } from "./notification-subscription-store.ts";
import type { Notification, Push } from "./push.ts";

export function createNotificationSender(
  subscriptions: NotificationSubscriptionStore,
  engine: Engine,
  push: Push,
) {
  /** The Player whose Turn is next, even when the last Move ended the Game. */
  function waitingPlayer(game: GameRecord): string {
    return engine.colorToMove(game) === "black"
      ? game.blackPlayerId
      : game.whitePlayerId;
  }

  async function notificationAbout(game: GameRecord): Promise<void> {
    const playerId = waitingPlayer(game);
    const notification: Notification = {
      type: "Notification",
      gameId: game.gameId,
      reason: engine.gameEnd(game) ? "game-ended" : "your-turn",
    };
    await settleAll(
      (await subscriptions.listFor(playerId)).map(async (subscription) => {
        const outcome = await push(subscription, notification);
        if (outcome === "gone") {
          await subscriptions.remove(playerId, subscription.endpoint);
        }
      }),
    );
  }

  return async ({ Records }: DynamoDBStreamEvent): Promise<void> => {
    const changes = Records.map(readGameChange).filter(
      (change) => change !== undefined,
    );
    await settleAll(
      changes
        .filter(({ isNewGame, newMoves }) => isNewGame || newMoves.length > 0)
        .map(({ game }) => notificationAbout(game)),
    );
  };
}

/** Lets every Notification go out before one that failed makes the batch be retried. */
async function settleAll(sends: Promise<void>[]): Promise<void> {
  const outcomes = await Promise.allSettled(sends);
  const failure = outcomes.find((outcome) => outcome.status === "rejected");
  if (failure) throw failure.reason;
}
