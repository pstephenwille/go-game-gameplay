import { randomUUID } from "node:crypto";
import { ResourceNotFoundException } from "@aws-sdk/client-dynamodb";
import { expect, test, vi } from "vitest";
import type { Move } from "../src/game.ts";
import { GameStore } from "../src/game-store.ts";
import {
  GAME_STARTED_AT,
  MOVE_MADE_AT,
  newGame,
} from "./support/gameplay-api.ts";
import { connectToDynamoDbLocal, createGamesTable } from "./support/tables.ts";

/** Enough to fill more than the 1 MB that DynamoDB returns at once. */
const GAME_COUNT = 10;
const MOVES_PER_GAME = 4000;

test("a Player's Games are all found when DynamoDB splits them up", async () => {
  const database = connectToDynamoDbLocal();
  const games = new GameStore(database, await createGamesTable(database));
  const blackPlayerId = randomUUID();
  const moves = Array.from({ length: MOVES_PER_GAME }, (_, index): Move => {
    return {
      type: "pass",
      moveNumber: index + 1,
      color: "black",
      madeAt: MOVE_MADE_AT,
    };
  });
  for (let count = 0; count < GAME_COUNT; count += 1) {
    await games.addIfNew({
      gameId: randomUUID(),
      blackPlayerId,
      whitePlayerId: randomUUID(),
      boardSize: 9,
      startedAt: GAME_STARTED_AT,
      moves,
    });
  }

  expect(await games.listFor(blackPlayerId)).toHaveLength(GAME_COUNT);
});

test("a Move the database fails to save is an error, and never mistaken for a Move that came too late", async () => {
  const games = new GameStore(
    connectToDynamoDbLocal(),
    "a-table-that-does-not-exist",
  );
  const pass: Move = {
    type: "pass",
    moveNumber: 1,
    color: "black",
    madeAt: MOVE_MADE_AT,
  };

  await expect(games.recordIfNext(randomUUID(), pass)).rejects.toThrow(
    ResourceNotFoundException,
  );
});

test("a new Game the database fails to save is an error, so that its start is tried again", async () => {
  const games = new GameStore(
    connectToDynamoDbLocal(),
    "a-table-that-does-not-exist",
  );

  await expect(games.addIfNew({ ...newGame(), moves: [] })).rejects.toThrow(
    ResourceNotFoundException,
  );
});

test("a Player can answer a Move right after it is made, so DynamoDB is asked for the Game's latest Moves", async () => {
  const database = connectToDynamoDbLocal();
  const games = new GameStore(database, await createGamesTable(database));
  const send = vi.spyOn(database, "send");

  await games.find(randomUUID());

  expect(send.mock.lastCall?.[0].input).toMatchObject({ ConsistentRead: true });
});
