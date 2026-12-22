import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import type { GameStarted } from "../src/game.ts";
import {
  type GameplayApi,
  newGame,
  startGameplayApi,
} from "./support/gameplay-api.ts";

let api: GameplayApi;
let game: GameStarted;

beforeEach(async () => {
  api = await startGameplayApi();
  game = newGame();
  await api.announceGame(game);
});

test.each(["blackPlayerId", "whitePlayerId"] as const)(
  "a started Game can be read by its %s, started when its Challenge was accepted, and has no Moves",
  async (player) => {
    const reply = await api.readGame(game[player], game.gameId);

    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({
      gameId: game.gameId,
      blackPlayerId: game.blackPlayerId,
      whitePlayerId: game.whitePlayerId,
      boardSize: 9,
      startedAt: game.startedAt,
      moves: [],
    });
  },
);

test("any other Player cannot read it", async () => {
  const reply = await api.readGame(randomUUID(), game.gameId);

  expect(reply.status).toBe(403);
  expect(reply.body.code).toBe("not-your-game");
});

test.each([
  ["that does not exist", randomUUID()],
  ["whose id is not a UUID", "not-a-uuid"],
])("a Game %s is not found", async (_reason, unknownId) => {
  const reply = await api.readGame(game.blackPlayerId, unknownId);

  expect(reply.status).toBe(404);
  expect(reply.body.code).toBe("game-not-found");
});

test("a token without a Player id is unauthenticated", async () => {
  const reply = await api.readGameWithoutPlayerId(game.gameId);

  expect(reply.status).toBe(401);
  expect(reply.body.code).toBe("unauthenticated");
});
