import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import type { GameStarted } from "../src/game.ts";
import {
  type GameplayApi,
  MOVE_MADE_AT,
  newGame,
  startGameplayApi,
} from "./support/gameplay-api.ts";

const CENTER = { column: 5, row: 5 };
const BESIDE_CENTER = { column: 6, row: 5 };
const FAR_CORNER = { column: 9, row: 9 };
const SIMULTANEOUS_REQUESTS = 10;

let api: GameplayApi;
let game: GameStarted;

beforeEach(async () => {
  api = await startGameplayApi();
  game = newGame();
  await api.announceGame(game);
});

const black = (moveNumber: number, point = CENTER) =>
  api.placeStone(game.blackPlayerId, game.gameId, moveNumber, point);

const white = (moveNumber: number, point = BESIDE_CENTER) =>
  api.placeStone(game.whitePlayerId, game.gameId, moveNumber, point);

async function recordedMoves() {
  return (await api.readGame(game.blackPlayerId, game.gameId)).body.moves;
}

const blackAtCenter = {
  type: "placement",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
  point: CENTER,
};

test("Black's first Stone is recorded", async () => {
  const reply = await black(1);

  expect(reply.status).toBe(201);
  expect(reply.body).toEqual(blackAtCenter);
  expect(await recordedMoves()).toEqual([blackAtCenter]);
});

test("White's answer is recorded after it", async () => {
  await black(1);

  await white(2);

  expect(await recordedMoves()).toEqual([
    blackAtCenter,
    {
      type: "placement",
      moveNumber: 2,
      color: "white",
      point: BESIDE_CENTER,
      madeAt: MOVE_MADE_AT,
    },
  ]);
});

test("White cannot move first", async () => {
  const reply = await white(1);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("not-your-turn");
});

test("Black cannot move twice in a row", async () => {
  await black(1);

  const reply = await black(2, FAR_CORNER);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("not-your-turn");
});

test("a repeated request is stale and records nothing more", async () => {
  await black(1);

  const reply = await black(1);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("stale-move-number");
  expect(await recordedMoves()).toHaveLength(1);
});

test("a move number ahead of the next one is stale", async () => {
  const reply = await black(3);

  expect(reply.status).toBe(409);
  expect(reply.body.code).toBe("stale-move-number");
});

test("of many requests for the same Move at once, one is recorded", async () => {
  const columns = Array.from(
    { length: SIMULTANEOUS_REQUESTS },
    (_, index) => (index % 9) + 1,
  );

  const replies = await Promise.all(
    columns.map((column) => black(1, { column, row: 1 })),
  );

  const rejected = replies.filter((reply) => reply.status !== 201);
  expect(rejected).toHaveLength(SIMULTANEOUS_REQUESTS - 1);
  for (const reply of rejected) {
    expect(reply.body.code).toBe("stale-move-number");
  }
  expect(await recordedMoves()).toHaveLength(1);
});

test("a second start of the same Game keeps the Stones placed since", async () => {
  await black(1);

  await api.announceGame(game);

  expect(await recordedMoves()).toEqual([blackAtCenter]);
});

test("any other Player cannot place a Stone", async () => {
  const reply = await api.placeStone(randomUUID(), game.gameId, 1, CENTER);

  expect(reply.status).toBe(403);
  expect(reply.body.code).toBe("not-your-game");
});

test.each([
  ["that does not exist", randomUUID()],
  ["whose id is not a UUID", "not-a-uuid"],
])("a Stone cannot be placed in a Game %s", async (_reason, unknownId) => {
  const reply = await api.placeStone(game.blackPlayerId, unknownId, 1, CENTER);

  expect(reply.status).toBe(404);
  expect(reply.body.code).toBe("game-not-found");
});

test("a Stone cannot be placed on another Stone", async () => {
  await black(1);

  const reply = await white(2, CENTER);

  expect(reply.status).toBe(422);
  expect(reply.body.code).toBe("point-occupied");
  expect(await recordedMoves()).toEqual([blackAtCenter]);
});

test("a Stone cannot be placed off the Board", async () => {
  const reply = await black(1, { column: 10, row: 5 });

  expect(reply.status).toBe(422);
  expect(reply.body.code).toBe("point-off-board");
  expect(await recordedMoves()).toEqual([]);
});

test("a 19×19 Game takes a Stone on its far corner", async () => {
  const largerGame: GameStarted = { ...newGame(), boardSize: 19 };
  await api.announceGame(largerGame);
  const farCorner = { column: 19, row: 19 };

  const reply = await api.placeStone(
    largerGame.blackPlayerId,
    largerGame.gameId,
    1,
    farCorner,
  );

  expect(reply.status).toBe(201);
  const { body } = await api.readGame(
    largerGame.blackPlayerId,
    largerGame.gameId,
  );
  expect(body).toMatchObject({ boardSize: 19, moves: [{ point: farCorner }] });
});

test("Self-Capture is rejected, and it is still that Player's turn", async () => {
  await black(1, { column: 2, row: 1 });
  await white(2, FAR_CORNER);
  await black(3, { column: 1, row: 2 });

  const reply = await white(4, { column: 1, row: 1 });

  expect(reply.status).toBe(422);
  expect(reply.body.code).toBe("self-capture");
  expect((await white(4, CENTER)).status).toBe(201);
});

test("Situational Superko is enforced, and it is still that Player's turn", async () => {
  const retakenPoint = { column: 2, row: 1 };
  await black(1, { column: 1, row: 2 });
  await white(2, { column: 3, row: 1 });
  await black(3, retakenPoint);
  await white(4, { column: 2, row: 2 });
  await black(5, FAR_CORNER);
  await white(6, { column: 1, row: 1 });

  const reply = await black(7, retakenPoint);

  expect(reply.status).toBe(422);
  expect(reply.body.code).toBe("situational-superko");
  expect((await black(7, CENTER)).status).toBe(201);
});

test("a Stone can be placed where one was captured", async () => {
  const corner = { column: 1, row: 1 };
  await black(1, { column: 2, row: 1 });
  await white(2, corner);
  await black(3, { column: 1, row: 2 });
  await white(4, FAR_CORNER);

  const reply = await black(5, corner);

  expect(reply.status).toBe(201);
  expect(await recordedMoves()).toHaveLength(5);
});

test.each([
  ["is not JSON", "Black at the center"],
  ["is empty", ""],
  ["is null", "null"],
  ["has no Point", '{ "moveNumber": 1 }'],
  ["has no move number", '{ "point": { "column": 5, "row": 5 } }'],
  [
    "has a Point without a row",
    '{ "moveNumber": 1, "point": { "column": 5 } }',
  ],
  [
    "has a column between lines",
    '{ "moveNumber": 1, "point": { "column": 1.5, "row": 5 } }',
  ],
  [
    "has a column before the first",
    '{ "moveNumber": 1, "point": { "column": 0, "row": 5 } }',
  ],
  [
    "has a move number that is not a number",
    '{ "moveNumber": "1", "point": { "column": 5, "row": 5 } }',
  ],
  [
    "has an unknown field",
    '{ "moveNumber": 1, "color": "white", "point": { "column": 5, "row": 5 } }',
  ],
])("a Placement whose body %s is malformed", async (_reason, requestBody) => {
  const reply = await api.submitPlacement(
    game.blackPlayerId,
    game.gameId,
    requestBody,
  );

  expect(reply.status).toBe(400);
  expect(reply.body.code).toBe("malformed-request");
  expect(await recordedMoves()).toEqual([]);
});
