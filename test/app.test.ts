import { randomUUID } from "node:crypto";
import { ResourceNotFoundException } from "@aws-sdk/client-dynamodb";
import { loadEngine } from "@pstephenwille/go-game-engine";
import { describe, expect, test } from "vitest";
import { createApp } from "../src/app.ts";
import type { Move } from "../src/game.ts";
import { GameStore } from "../src/game-store.ts";
import { NotificationSubscriptionStore } from "../src/notification-subscription-store.ts";
import { newGame } from "./support/gameplay-api.ts";
import {
  connectToDynamoDbLocal,
  createGamesTable,
  createNotificationSubscriptionsTable,
} from "./support/tables.ts";

const MISSING_TABLE = "a-table-that-does-not-exist";
const database = connectToDynamoDbLocal();

function signedInAs(playerId: string) {
  return {
    event: {
      requestContext: { authorizer: { jwt: { claims: { playerId } } } },
    },
  };
}

test("a Move is recorded with the time it was made", async () => {
  const games = new GameStore(database, await createGamesTable(database));
  const subscriptions = new NotificationSubscriptionStore(
    database,
    await createNotificationSubscriptionsTable(database),
  );
  const app = createApp(games, await loadEngine(), subscriptions);
  const game = newGame();
  await games.addIfNew({ ...game, moves: [] });
  const before = Date.now();

  const response = await app.request(
    `/games/${game.gameId}/passes`,
    { method: "POST", body: '{ "moveNumber": 1 }' },
    signedInAs(game.blackPlayerId),
  );

  const { madeAt } = (await response.json()) as Move;
  expect(Date.parse(madeAt)).toBeGreaterThanOrEqual(before);
  expect(Date.parse(madeAt)).toBeLessThanOrEqual(Date.now());
});

describe("When the database fails, the request fails too, instead of being answered as if it had worked", () => {
  test.each([
    ["reading Games", "GET", "/games"],
    [
      "turning Notifications off",
      "DELETE",
      "/notification-subscription?endpoint=https://web.push.apple.com/browser",
    ],
  ])("for %s", async (_request, method, path) => {
    const app = createApp(
      new GameStore(database, MISSING_TABLE),
      await loadEngine(),
      new NotificationSubscriptionStore(database, MISSING_TABLE),
    );

    await expect(
      Promise.resolve(app.request(path, { method }, signedInAs(randomUUID()))),
    ).rejects.toThrow(ResourceNotFoundException);
  });
});
