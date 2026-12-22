import { beforeEach, describe, expect, test } from "vitest";
import type { GameStarted } from "../src/game.ts";
import {
  type GameplayApi,
  newGame,
  startGameplayApi,
} from "./support/gameplay-api.ts";

const BLACK_STONE = { column: 1, row: 1 };
const WHITE_STONE = { column: 9, row: 9 };

let api: GameplayApi;
let game: GameStarted;

beforeEach(async () => {
  api = await startGameplayApi();
  game = newGame();
  await api.announceGame(game);
});

const black = () => game.blackPlayerId;
const white = () => game.whitePlayerId;

async function readRecord() {
  return (await api.readGame(black(), game.gameId)).body;
}

/** One Stone each on a 9×9 Board, then Black proposes White's Stone as dead. */
async function proposeWhiteStone(): Promise<void> {
  await api.placeStone(black(), game.gameId, 1, BLACK_STONE);
  await api.placeStone(white(), game.gameId, 2, WHITE_STONE);
  await api.pass(black(), game.gameId, 3);
  await api.pass(white(), game.gameId, 4);
  await api.proposeDeadStones(black(), game.gameId, 5, [WHITE_STONE]);
}

describe("A Game still in play", () => {
  test("records no Winner and no Scores", async () => {
    await api.placeStone(black(), game.gameId, 1, BLACK_STONE);

    const record = await readRecord();

    expect(record).not.toHaveProperty("winner");
    expect(record).not.toHaveProperty("scores");
  });
});

describe("A Game that ended with a Resignation", () => {
  test("records the other Player as the Winner when Black resigns, and no Scores", async () => {
    await api.resign(black(), game.gameId, 1);

    const record = await readRecord();

    expect(record.winner).toBe("white");
    expect(record).not.toHaveProperty("scores");
  });

  test("records the other Player as the Winner when White resigns, and no Scores", async () => {
    await api.placeStone(black(), game.gameId, 1, BLACK_STONE);
    await api.resign(white(), game.gameId, 2);

    const record = await readRecord();

    expect(record.winner).toBe("black");
    expect(record).not.toHaveProperty("scores");
  });
});

describe("A Game that ended with White's Acceptance of Black's proposal", () => {
  test("records both Scores with White's dead Stone removed, and Black as the Winner", async () => {
    await proposeWhiteStone();
    await api.accept(white(), game.gameId, 6);

    const record = await readRecord();

    expect(record.scores).toEqual({ black: 81, white: 7.5 });
    expect(record.winner).toBe("black");
  });
});

describe("A Game that ended when both Players passed after a Dispute", () => {
  test("records both Scores with every Stone counted, and White as the Winner by Komi", async () => {
    await proposeWhiteStone();
    await api.dispute(white(), game.gameId, 6);
    await api.pass(black(), game.gameId, 7);
    await api.pass(white(), game.gameId, 8);

    const record = await readRecord();

    expect(record.scores).toEqual({ black: 1, white: 8.5 });
    expect(record.winner).toBe("white");
  });
});
