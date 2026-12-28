import { beforeEach, describe, expect, test } from "vitest";
import type { GameStarted, Point } from "../src/game.ts";
import {
  type GameplayApi,
  MOVE_MADE_AT,
  newGame,
  startGameplayApi,
} from "./support/gameplay-api.ts";

const BLACK_STONE = { column: 1, row: 1 };
const WHITE_STONE = { column: 9, row: 9 };
const EMPTY_POINT = { column: 5, row: 5 };
const OFF_THE_BOARD = { column: 10, row: 9 };

let api: GameplayApi;
let game: GameStarted;

beforeEach(async () => {
  api = await startGameplayApi();
  game = newGame();
  await api.announceGame(game);
});

const black = () => game.blackPlayerId;
const white = () => game.whitePlayerId;

async function recordedMoves() {
  return (await api.readGame(black(), game.gameId)).body.moves;
}

/** One Stone each, then both Players pass, so Black's proposal is move 5. */
async function bothPass(): Promise<void> {
  await api.placeStone(black(), game.gameId, 1, BLACK_STONE);
  await api.placeStone(white(), game.gameId, 2, WHITE_STONE);
  await api.pass(black(), game.gameId, 3);
  await api.pass(white(), game.gameId, 4);
}

const propose = (candidates: Point[]) =>
  api.proposeDeadStones(black(), game.gameId, 5, candidates);

/** The proposal is move 5, so White answers with move 6. */
async function proposeWhiteStone(): Promise<void> {
  await bothPass();
  await propose([WHITE_STONE]);
}

describe("a Dead Stone Proposal", () => {
  test("is recorded once both Players pass", async () => {
    await bothPass();
    const proposal = {
      type: "dead-stone-proposal",
      moveNumber: 5,
      color: "black",
      madeAt: MOVE_MADE_AT,
      candidates: [WHITE_STONE],
    };

    const reply = await propose([WHITE_STONE]);

    expect(reply.status).toBe(201);
    expect(reply.body).toEqual(proposal);
    expect((await recordedMoves())?.at(-1)).toEqual(proposal);
  });

  test("may have no candidates", async () => {
    await bothPass();

    const reply = await propose([]);

    expect(reply.status).toBe(201);
  });

  test("is rejected before both Players pass", async () => {
    const reply = await api.proposeDeadStones(black(), game.gameId, 1, []);

    expect(reply.status).toBe(422);
    expect(reply.body.code).toBe("no-dead-stone-proposal-due");
    expect(await recordedMoves()).toEqual([]);
  });

  test.each([
    ["point-empty", EMPTY_POINT],
    ["own-stone", BLACK_STONE],
    ["point-off-board", OFF_THE_BOARD],
  ])("is rejected as %s", async (code, candidate) => {
    await bothPass();

    const reply = await propose([candidate]);

    expect(reply.status).toBe(422);
    expect(reply.body.code).toBe(code);
    expect(await recordedMoves()).toHaveLength(4);
  });

  test("is rejected from White", async () => {
    await bothPass();

    const reply = await api.proposeDeadStones(white(), game.gameId, 5, []);

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("not-your-turn");
  });

  test.each([
    "{}",
    '{ "candidates": [] }',
    '{ "moveNumber": 0, "candidates": [] }',
    '{ "moveNumber": "5", "candidates": [] }',
    '{ "moveNumber": 5, "candidates": [], "color": "white" }',
    '{ "moveNumber": 5 }',
    '{ "moveNumber": 5, "candidates": {} }',
    '{ "moveNumber": 5, "candidates": [{ "column": 9 }] }',
    '{ "moveNumber": 5, "candidates": [{ "column": 9, "row": 9 }, { "column": 9, "row": 9 }] }',
  ])("is rejected when its body is malformed: %j", async (requestBody) => {
    await bothPass();

    const reply = await api.submitMove(
      "dead-stone-proposals",
      black(),
      game.gameId,
      requestBody,
    );

    expect(reply.status).toBe(400);
    expect(reply.body.code).toBe("malformed-request");
  });

  test("is due instead of Black's Pass", async () => {
    await bothPass();

    const reply = await api.pass(black(), game.gameId, 5);

    expect(reply.status).toBe(422);
    expect(reply.body.code).toBe("dead-stone-proposal-due");
  });

  test("leaves Black free to resign", async () => {
    await bothPass();

    const reply = await api.resign(black(), game.gameId, 5);

    expect(reply.status).toBe(201);
  });
});

describe("an Acceptance", () => {
  test("is recorded and ends the Game", async () => {
    await proposeWhiteStone();

    const reply = await api.accept(white(), game.gameId, 6);

    expect(reply.status).toBe(201);
    expect(reply.body).toEqual({
      type: "acceptance",
      moveNumber: 6,
      color: "white",
      madeAt: MOVE_MADE_AT,
    });
    const afterwards = await api.pass(black(), game.gameId, 7);
    expect(afterwards.status).toBe(409);
    expect(afterwards.body.code).toBe("game-ended");
  });

  test("is rejected with nothing to answer", async () => {
    await api.placeStone(black(), game.gameId, 1, BLACK_STONE);

    const reply = await api.accept(white(), game.gameId, 2);

    expect(reply.status).toBe(422);
    expect(reply.body.code).toBe("no-candidates-to-answer");
  });

  test("is rejected from Black", async () => {
    await proposeWhiteStone();

    const reply = await api.accept(black(), game.gameId, 6);

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("not-your-turn");
  });

  test("is due instead of White's Placement", async () => {
    await proposeWhiteStone();

    const reply = await api.placeStone(white(), game.gameId, 6, EMPTY_POINT);

    expect(reply.status).toBe(422);
    expect(reply.body.code).toBe("answer-due");
  });
});

describe("a Dispute", () => {
  test("is recorded, and it is Black's turn", async () => {
    await proposeWhiteStone();

    const reply = await api.dispute(white(), game.gameId, 6);

    expect(reply.status).toBe(201);
    expect(reply.body).toEqual({
      type: "dispute",
      moveNumber: 6,
      color: "white",
      madeAt: MOVE_MADE_AT,
    });
    const next = await api.placeStone(black(), game.gameId, 7, EMPTY_POINT);
    expect(next.status).toBe(201);
  });

  test("lets the next two Passes end the Game", async () => {
    await proposeWhiteStone();
    await api.dispute(white(), game.gameId, 6);
    await api.pass(black(), game.gameId, 7);
    await api.pass(white(), game.gameId, 8);

    const reply = await api.proposeDeadStones(black(), game.gameId, 9, []);

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("game-ended");
  });
});

describe("After Black proposes White's dead Stones", () => {
  describe("White's Acceptance", () => {
    test("can identify Black Stones, which Black then answers", async () => {
      await proposeWhiteStone();

      const reply = await api.acceptIdentifying(white(), game.gameId, 6, [
        BLACK_STONE,
      ]);

      expect(reply.status).toBe(201);
      expect(reply.body).toEqual({
        type: "acceptance",
        moveNumber: 6,
        color: "white",
        madeAt: MOVE_MADE_AT,
        candidates: [BLACK_STONE],
      });
      const whitesNextMove = await api.pass(white(), game.gameId, 7);
      expect(whitesNextMove.body.code).toBe("not-your-turn");
    });

    test("can identify no Stones, which ends the Game", async () => {
      await proposeWhiteStone();

      const reply = await api.acceptIdentifying(white(), game.gameId, 6, []);

      expect(reply.status).toBe(201);
      expect(reply.body).toEqual({
        type: "acceptance",
        moveNumber: 6,
        color: "white",
        madeAt: MOVE_MADE_AT,
      });
      const afterwards = await api.pass(black(), game.gameId, 7);
      expect(afterwards.body.code).toBe("game-ended");
    });

    test.each([
      ["point-empty", EMPTY_POINT],
      ["own-stone", WHITE_STONE],
      ["point-off-board", OFF_THE_BOARD],
    ])("cannot identify a candidate that is %s", async (code, candidate) => {
      await proposeWhiteStone();

      const reply = await api.acceptIdentifying(white(), game.gameId, 6, [
        candidate,
      ]);

      expect(reply.status).toBe(422);
      expect(reply.body.code).toBe(code);
      expect(await recordedMoves()).toHaveLength(5);
    });

    test.each([
      "{}",
      '{ "moveNumber": 0 }',
      '{ "moveNumber": "6" }',
      '{ "moveNumber": 6, "color": "black" }',
      '{ "moveNumber": 6, "candidates": {} }',
      '{ "moveNumber": 6, "candidates": [{ "column": 1 }] }',
      '{ "moveNumber": 6, "candidates": [{ "column": 1, "row": 1 }, { "column": 1, "row": 1 }] }',
    ])("cannot have a malformed body: %j", async (requestBody) => {
      await proposeWhiteStone();

      const reply = await api.submitMove(
        "acceptances",
        white(),
        game.gameId,
        requestBody,
      );

      expect(reply.status).toBe(400);
      expect(reply.body.code).toBe("malformed-request");
    });
  });
});

describe("After White accepts Black's proposal and identifies Black Stones", () => {
  async function whiteIdentifiesBlackStone(): Promise<void> {
    await proposeWhiteStone();
    await api.acceptIdentifying(white(), game.gameId, 6, [BLACK_STONE]);
  }

  describe("Black's answer to White's candidates", () => {
    test("can accept them, which ends the Game", async () => {
      await whiteIdentifiesBlackStone();

      const reply = await api.accept(black(), game.gameId, 7);

      expect(reply.status).toBe(201);
      expect(reply.body).toEqual({
        type: "acceptance",
        moveNumber: 7,
        color: "black",
        madeAt: MOVE_MADE_AT,
      });
      const afterwards = await api.pass(white(), game.gameId, 8);
      expect(afterwards.body.code).toBe("game-ended");
    });

    test("can dispute them, which gives Black the next Turn", async () => {
      await whiteIdentifiesBlackStone();

      const reply = await api.dispute(black(), game.gameId, 7);

      expect(reply.status).toBe(201);
      expect(reply.body).toEqual({
        type: "dispute",
        moveNumber: 7,
        color: "black",
        madeAt: MOVE_MADE_AT,
      });
      const whitesMove = await api.placeStone(
        white(),
        game.gameId,
        8,
        EMPTY_POINT,
      );
      expect(whitesMove.body.code).toBe("not-your-turn");
      const blacksMove = await api.placeStone(
        black(),
        game.gameId,
        8,
        EMPTY_POINT,
      );
      expect(blacksMove.status).toBe(201);
    });

    test("cannot identify Stones of its own", async () => {
      await whiteIdentifiesBlackStone();

      const reply = await api.acceptIdentifying(black(), game.gameId, 7, [
        WHITE_STONE,
      ]);

      expect(reply.status).toBe(422);
      expect(reply.body.code).toBe("candidates-not-allowed");
    });

    test("cannot be a Pass", async () => {
      await whiteIdentifiesBlackStone();

      const reply = await api.pass(black(), game.gameId, 7);

      expect(reply.status).toBe(422);
      expect(reply.body.code).toBe("answer-due");
    });

    test("cannot come from White", async () => {
      await whiteIdentifiesBlackStone();

      const reply = await api.accept(white(), game.gameId, 7);

      expect(reply.status).toBe(409);
      expect(reply.body.code).toBe("not-your-turn");
    });
  });
});
