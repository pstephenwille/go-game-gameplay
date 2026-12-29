import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createGameStartHandler } from "../src/create-game.ts";
import type { GameStarted } from "../src/game.ts";
import { GameStore } from "../src/game-store.ts";
import { GAME_STARTED_AT, newGame } from "./support/gameplay-api.ts";
import {
  playersEventProblems,
  schemaProblems,
} from "./support/gameplay-contract.ts";
import { queued } from "./support/queued-game-starts.ts";
import { connectToDynamoDbLocal, createGamesTable } from "./support/tables.ts";

const database = connectToDynamoDbLocal();
let gamesTable: string;
let games: GameStore;
let failedStarts: string[];
let now: Date;

beforeEach(async () => {
  gamesTable = await createGamesTable(database);
  games = new GameStore(database, gamesTable);
  failedStarts = [];
  now = new Date(GAME_STARTED_AT);
});

async function announce(...gameStarts: GameStarted[]): Promise<void> {
  for (const gameStarted of gameStarts) {
    expect(playersEventProblems("game-started", gameStarted)).toBe("");
  }
  const createGames = createGameStartHandler(
    games,
    async (gameStart) => {
      failedStarts.push(gameStart);
    },
    () => now,
  );
  await createGames(queued(...gameStarts));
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

describe("When a Game's start is waiting in the queue", () => {
  test("the Game is created with its Players and Board Size, and no Moves", async () => {
    const gameStarted = newGame();

    await announce(gameStarted);

    const { type: _type, ...game } = gameStarted;
    expect(await games.find(game.gameId)).toEqual({ ...game, moves: [] });
  });

  test("a Game whose Challenge was accepted just now is created", async () => {
    const gameStarted = { ...newGame(), startedAt: new Date().toISOString() };
    const createGames = createGameStartHandler(games, async () => {
      throw new Error("A new start is never a Failed Start");
    });

    await createGames(queued(gameStarted));

    expect(await games.find(gameStarted.gameId)).toBeDefined();
  });

  test("a start that is delivered twice never replaces a Game that already has Moves", async () => {
    const gameStarted = newGame();
    const pass = {
      type: "pass",
      moveNumber: 1,
      color: "black",
      madeAt: GAME_STARTED_AT,
    } as const;
    await announce(gameStarted);
    await games.recordIfNext(gameStarted.gameId, pass);

    await announce(gameStarted);

    expect((await games.find(gameStarted.gameId))?.moves).toEqual([pass]);
  });

  test("a start that the database fails to save is an error, so the queue tries it again, and the next try creates the Game", async () => {
    const gameStarted = newGame();
    vi.spyOn(database, "send").mockRejectedValueOnce(
      new Error("The database doesn't answer"),
    );

    await expect(announce(gameStarted)).rejects.toThrow(
      "The database doesn't answer",
    );
    expect(await games.find(gameStarted.gameId)).toBeUndefined();

    await announce(gameStarted);
    expect(await games.find(gameStarted.gameId)).toBeDefined();
  });
});

describe("When a Game couldn't be created within 20 hours of its Challenge being accepted", () => {
  const JUST_BEFORE_20_HOURS = new Date("2026-12-23T04:59:59.999Z");
  const AT_20_HOURS = new Date("2026-12-23T05:00:00.000Z");

  test("it is still created just before the 20 hours are over", async () => {
    const gameStarted = newGame();
    now = JUST_BEFORE_20_HOURS;

    await announce(gameStarted);

    expect(await games.find(gameStarted.gameId)).toBeDefined();
    expect(failedStarts).toEqual([]);
  });

  test("it is never created once they are over, and its start is set aside as a Failed Start", async () => {
    const gameStarted = newGame();
    now = AT_20_HOURS;

    await announce(gameStarted);

    expect(await games.find(gameStarted.gameId)).toBeUndefined();
    expect(failedStarts).toEqual(
      queued(gameStarted).Records.map(({ body }) => body),
    );
  });

  test("a start that arrives again for a Game that exists isn't a Failed Start, however old it is", async () => {
    const gameStarted = newGame();
    await announce(gameStarted);
    now = AT_20_HOURS;

    await announce(gameStarted);

    expect(await games.find(gameStarted.gameId)).toBeDefined();
    expect(failedStarts).toEqual([]);
  });
});
