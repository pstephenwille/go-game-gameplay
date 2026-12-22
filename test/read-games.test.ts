import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import {
  type GameplayApi,
  newGame,
  type Reply,
  startGameplayApi,
} from "./support/gameplay-api.ts";

const CENTER = { column: 5, row: 5 };
const STARTED = new Date("2026-12-11T10:00:00.000Z");
const LATER = new Date("2026-12-12T11:30:00.000Z");

function gameIds({ body }: Reply): string[] {
  return (body.games ?? []).map(({ game }) => game.gameId).toSorted();
}

async function startGame(
  api: GameplayApi,
  players: { blackPlayerId?: string; whitePlayerId?: string } = {},
) {
  const game = { ...newGame(), ...players };
  await api.announceGame(game);
  return game;
}

test("a Player reads the Games they play as either Color, and no others", async () => {
  const api = await startGameplayApi();
  const playerId = randomUUID();
  const asBlack = await startGame(api, { blackPlayerId: playerId });
  const asWhite = await startGame(api, { whitePlayerId: playerId });
  await startGame(api);

  const reply = await api.readGames(playerId);

  expect(reply.status).toBe(200);
  expect(gameIds(reply)).toEqual([asBlack.gameId, asWhite.gameId].toSorted());
});

test("a Player without Games reads an empty list", async () => {
  const api = await startGameplayApi();

  const reply = await api.readGames(randomUUID());

  expect(reply).toEqual({ status: 200, body: { games: [] } });
});

test("a finished Game is still listed", async () => {
  const api = await startGameplayApi();
  const { gameId, blackPlayerId, whitePlayerId } = await startGame(api);
  await api.resign(blackPlayerId, gameId, 1);

  const reply = await api.readGames(whitePlayerId);

  expect(reply.body.games).toMatchObject([
    { game: { gameId, moves: [{ type: "resignation" }] } },
  ]);
});

test("a Game without Moves was last played when it started", async () => {
  const api = await startGameplayApi(() => STARTED);
  const { blackPlayerId } = await startGame(api);

  const { body } = await api.readGames(blackPlayerId);

  expect(body.games?.[0].lastPlayedAt).toBe(STARTED.toISOString());
});

test("a Game with Moves was last played at its latest one", async () => {
  let time = STARTED;
  const api = await startGameplayApi(() => time);
  const { gameId, blackPlayerId } = await startGame(api);
  time = LATER;
  await api.placeStone(blackPlayerId, gameId, 1, CENTER);

  const { body } = await api.readGames(blackPlayerId);

  expect(body.games?.[0].lastPlayedAt).toBe(LATER.toISOString());
});

test("each Move records the time it was made", async () => {
  let time = STARTED;
  const api = await startGameplayApi(() => time);
  const { gameId, blackPlayerId } = await startGame(api);
  time = LATER;
  await api.placeStone(blackPlayerId, gameId, 1, CENTER);

  const { body } = await api.readGame(blackPlayerId, gameId);

  expect(body.moves).toMatchObject([{ madeAt: LATER.toISOString() }]);
});

test("a refused Move does not change when a Game was last played", async () => {
  let time = STARTED;
  const api = await startGameplayApi(() => time);
  const { gameId, whitePlayerId } = await startGame(api);
  time = LATER;
  await api.placeStone(whitePlayerId, gameId, 1, CENTER);

  const { body } = await api.readGames(whitePlayerId);

  expect(body.games?.[0].lastPlayedAt).toBe(STARTED.toISOString());
});

test("a request without a Player id is unauthenticated", async () => {
  const api = await startGameplayApi();

  const reply = await api.readGamesWithoutPlayerId();

  expect(reply.status).toBe(401);
  expect(reply.body.code).toBe("unauthenticated");
});
