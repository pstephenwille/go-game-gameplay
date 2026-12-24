import { GetCommand } from "@aws-sdk/lib-dynamodb";
import type { EventBridgeEvent } from "aws-lambda";
import { beforeEach, describe, expect, test } from "vitest";
import { createGameStartHandler } from "../src/create-game.ts";
import type { GameStarted } from "../src/game.ts";
import { GameStore } from "../src/game-store.ts";
import { newGame } from "./support/gameplay-api.ts";
import {
  playersEventProblems,
  schemaProblems,
} from "./support/gameplay-contract.ts";
import { connectToDynamoDbLocal, createGamesTable } from "./support/tables.ts";

const database = connectToDynamoDbLocal();
let gamesTable: string;
let games: GameStore;

beforeEach(async () => {
  gamesTable = await createGamesTable(database);
  games = new GameStore(database, gamesTable);
});

async function announce(gameStarted: GameStarted): Promise<void> {
  expect(playersEventProblems("game-started", gameStarted)).toBe("");
  await createGameStartHandler(games)({
    detail: gameStarted,
  } as EventBridgeEvent<"GameStarted", GameStarted>);
}

async function readSaved(gameId: string) {
  const { Item } = await database.send(
    new GetCommand({ TableName: gamesTable, Key: { gameId } }),
  );
  return Item;
}

describe("When a Game starts", () => {
  test("both Player Names are saved with it, for its Notifications", async () => {
    const gameStarted = {
      ...newGame(),
      blackPlayerName: "Ana.Torres",
      whitePlayerName: "Ben.Okafor",
    };

    await announce(gameStarted);

    expect(await readSaved(gameStarted.gameId)).toMatchObject({
      blackPlayerName: "Ana.Torres",
      whitePlayerName: "Ben.Okafor",
    });
  });

  test("its Game Record leaves the Player Names out", async () => {
    const gameStarted = { ...newGame(), blackPlayerName: "Ana.Torres" };

    await announce(gameStarted);

    const gameRecord = await games.find(gameStarted.gameId);
    expect(schemaProblems("game-record", gameRecord)).toBe("");
  });

  test("a Player without a Player Name has none saved", async () => {
    const gameStarted = { ...newGame(), blackPlayerName: "Ana.Torres" };

    await announce(gameStarted);

    expect(await readSaved(gameStarted.gameId)).not.toHaveProperty(
      "whitePlayerName",
    );
  });
});
