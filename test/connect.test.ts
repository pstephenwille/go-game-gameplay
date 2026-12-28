import { randomUUID } from "node:crypto";
import { ResourceNotFoundException } from "@aws-sdk/client-dynamodb";
import { beforeEach, expect, test, vi } from "vitest";
import { type ConnectEvent, createConnectHandler } from "../src/connect.ts";
import { ConnectionStore } from "../src/connection-store.ts";
import { GameStore } from "../src/game-store.ts";
import { GAME_STARTED_AT, newGame } from "./support/gameplay-api.ts";
import { connectToDynamoDbLocal, createTable } from "./support/tables.ts";

const TWO_HOURS_IN_SECONDS = 2 * 60 * 60;
const NOW = new Date("2026-12-10T12:00:00Z");
const CONNECTION_ID = "connection-1";
const { gameId, blackPlayerId, whitePlayerId } = newGame();

let connections: ConnectionStore;
let connect: (playerId: string, gameId?: string) => Promise<number>;

beforeEach(async () => {
  const database = connectToDynamoDbLocal();
  const games = new GameStore(database, await createTable(database, "gameId"));
  await games.addIfNew({
    gameId,
    blackPlayerId,
    whitePlayerId,
    boardSize: 9,
    startedAt: GAME_STARTED_AT,
    moves: [],
  });
  connections = new ConnectionStore(
    database,
    await createTable(database, "gameId", "connectionId"),
    () => NOW,
  );
  const handler = createConnectHandler(games, connections);

  connect = async (playerId, requestedGameId) => {
    const event: ConnectEvent = {
      queryStringParameters: { gameId: requestedGameId },
      requestContext: {
        connectionId: CONNECTION_ID,
        authorizer: { playerId },
      },
    };
    return (await handler(event)).statusCode;
  };
});

test.each([
  ["Black", blackPlayerId],
  ["White", whitePlayerId],
])("%s connects to their Game", async (_color, playerId) => {
  expect(await connect(playerId, gameId)).toBe(200);

  expect(await connections.listFor(gameId)).toEqual([
    {
      gameId,
      connectionId: CONNECTION_ID,
      expiresAt: NOW.getTime() / 1000 + TWO_HOURS_IN_SECONDS,
    },
  ]);
});

test.each([
  ["any other Player", randomUUID(), gameId, 403],
  ["a Player of a Game that does not exist", blackPlayerId, randomUUID(), 404],
  ["a Player who names no Game", blackPlayerId, undefined, 404],
])("%s is refused", async (_who, playerId, requestedGameId, statusCode) => {
  expect(await connect(playerId, requestedGameId)).toBe(statusCode);

  expect(await connections.listFor(gameId)).toEqual([]);
});

test("a connection fails when the database does, instead of being answered as refused", async () => {
  const missingTable = "a-table-that-does-not-exist";
  const database = connectToDynamoDbLocal();
  const connectWithoutDatabase = createConnectHandler(
    new GameStore(database, missingTable),
    connections,
  );

  await expect(
    connectWithoutDatabase({
      queryStringParameters: { gameId },
      requestContext: {
        connectionId: CONNECTION_ID,
        authorizer: { playerId: blackPlayerId },
      },
    }),
  ).rejects.toThrow(ResourceNotFoundException);
});

test("a Stone is sent to a Player who connected just before it, so DynamoDB is asked for its latest connections", async () => {
  const database = connectToDynamoDbLocal();
  const send = vi.spyOn(database, "send");
  const store = new ConnectionStore(
    database,
    await createTable(database, "gameId", "connectionId"),
  );

  await store.listFor(gameId);

  expect(send.mock.lastCall?.[0].input).toMatchObject({ ConsistentRead: true });
});
