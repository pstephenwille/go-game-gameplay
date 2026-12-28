import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "vitest";
import type { GameStarted } from "../src/game.ts";
import {
  type GameplayApi,
  MOVE_MADE_AT,
  newGame,
  startGameplayApi,
} from "./support/gameplay-api.ts";

const CENTER = { column: 5, row: 5 };

let api: GameplayApi;
let game: GameStarted;

beforeEach(async () => {
  api = await startGameplayApi();
  game = newGame();
  await api.announceGame(game);
});

const black = (moveNumber: number) =>
  api.placeStone(game.blackPlayerId, game.gameId, moveNumber, CENTER);
const blackPasses = (moveNumber: number) =>
  api.pass(game.blackPlayerId, game.gameId, moveNumber);
const whitePasses = (moveNumber: number) =>
  api.pass(game.whitePlayerId, game.gameId, moveNumber);

/** Two Passes end the Game only after a Dispute: AGA Rule 10. */
async function endByPasses(): Promise<void> {
  await blackPasses(1);
  await whitePasses(2);
  await api.proposeDeadStones(game.blackPlayerId, game.gameId, 3, []);
  await api.dispute(game.whitePlayerId, game.gameId, 4);
  await blackPasses(5);
  await whitePasses(6);
}

async function recordedMoves() {
  return (await api.readGame(game.blackPlayerId, game.gameId)).body.moves;
}

test("a Pass is recorded, and it is the other Player's turn", async () => {
  const pass = {
    type: "pass",
    moveNumber: 1,
    color: "black",
    madeAt: MOVE_MADE_AT,
  };

  const reply = await blackPasses(1);

  expect(reply.status).toBe(201);
  expect(reply.body).toEqual(pass);
  expect(await recordedMoves()).toEqual([pass]);
  expect((await whitePasses(2)).status).toBe(201);
});

test("a Resignation is recorded", async () => {
  const resignation = {
    type: "resignation",
    moveNumber: 1,
    color: "black",
    madeAt: MOVE_MADE_AT,
  };

  const reply = await api.resign(game.blackPlayerId, game.gameId, 1);

  expect(reply.status).toBe(201);
  expect(reply.body).toEqual(resignation);
  expect(await recordedMoves()).toEqual([resignation]);
});

describe.each(["passes", "resignations"] as const)("one of the %s", (kind) => {
  const submit = (playerId: string, requestBody: string) =>
    api.submitMove(kind, playerId, game.gameId, requestBody);

  test("is rejected on the opponent's turn", async () => {
    const reply = await submit(game.whitePlayerId, '{ "moveNumber": 1 }');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("not-your-turn");
    expect(await recordedMoves()).toEqual([]);
  });

  test("is recorded only once when sent twice", async () => {
    await submit(game.blackPlayerId, '{ "moveNumber": 1 }');

    const reply = await submit(game.blackPlayerId, '{ "moveNumber": 1 }');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("stale-move-number");
    expect(await recordedMoves()).toHaveLength(1);
  });

  test.each(["", "{}", '{ "moveNumber": "1" }'])(
    "is rejected when its body is malformed: %j",
    async (requestBody) => {
      const reply = await submit(game.blackPlayerId, requestBody);

      expect(reply.status).toBe(400);
      expect(reply.body.code).toBe("malformed-request");
    },
  );

  test("is rejected from any other Player", async () => {
    const reply = await submit(randomUUID(), '{ "moveNumber": 1 }');

    expect(reply.status).toBe(403);
    expect(reply.body.code).toBe("not-your-game");
  });

  test("is rejected after a Resignation", async () => {
    await api.resign(game.blackPlayerId, game.gameId, 1);

    const reply = await submit(game.whitePlayerId, '{ "moveNumber": 2 }');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("game-ended");
    expect(await recordedMoves()).toHaveLength(1);
  });

  test("is rejected after the final Pass", async () => {
    await endByPasses();

    const reply = await submit(game.blackPlayerId, '{ "moveNumber": 7 }');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe("game-ended");
  });
});

test("After a Player resigns, their next Move is rejected because the Game has ended, not because it is the other Player's turn", async () => {
  await api.resign(game.blackPlayerId, game.gameId, 1);

  const reply = await blackPasses(2);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("game-ended");
});

test("a Placement is rejected after Game End", async () => {
  await endByPasses();

  const reply = await black(7);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("game-ended");
});

test("a Black Pass after a White Pass does not end the Game", async () => {
  await black(1);
  await whitePasses(2);
  await blackPasses(3);

  const reply = await whitePasses(4);

  expect(reply.status).toBe(201);
});
