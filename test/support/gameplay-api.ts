import { randomUUID } from "node:crypto";
import { loadEngine } from "@pstephenwille/go-game-engine";
import type { EventBridgeEvent } from "aws-lambda";
import { AlertSubscriptionStore } from "../../src/alert-subscription-store.ts";
import { createApp } from "../../src/app.ts";
import { createGameStartHandler } from "../../src/create-game.ts";
import type { GameRecord, GameStarted, Move, Point } from "../../src/game.ts";
import { GameStore } from "../../src/game-store.ts";
import {
  assertMatchesContract,
  type ContractMethod,
} from "./gameplay-contract.ts";
import {
  connectToDynamoDbLocal,
  createAlertSubscriptionsTable,
  createGamesTable,
} from "./tables.ts";

const NO_CONTENT = 204;
const ALERT_PATH = "/alert-subscription";

interface ListedGame {
  game: GameRecord;
  lastPlayedAt: string;
}

interface ReplyBody {
  games?: ListedGame[];
  code?: string;
  moves?: Move[];
}

export type MoveKind = "placements" | "passes" | "resignations";

export interface Reply {
  status: number;
  body: ReplyBody;
}

export interface GameplayApi {
  announceGame(gameStarted: GameStarted): Promise<void>;
  readGames(playerId: string): Promise<Reply>;
  readGamesWithoutPlayerId(): Promise<Reply>;
  readGame(playerId: string, gameId: string): Promise<Reply>;
  readGameWithoutPlayerId(gameId: string): Promise<Reply>;
  placeStone(
    playerId: string,
    gameId: string,
    moveNumber: number,
    point: Point,
  ): Promise<Reply>;
  submitPlacement(
    playerId: string,
    gameId: string,
    requestBody: string,
  ): Promise<Reply>;
  pass(playerId: string, gameId: string, moveNumber: number): Promise<Reply>;
  resign(playerId: string, gameId: string, moveNumber: number): Promise<Reply>;
  submitMove(
    kind: MoveKind,
    playerId: string,
    gameId: string,
    requestBody: string,
  ): Promise<Reply>;
  turnOnAlerts(playerId: string, requestBody: string): Promise<Reply>;
  turnOnAlertsWithoutPlayerId(requestBody: string): Promise<Reply>;
  turnOffAlerts(playerId: string, query: string): Promise<Reply>;
  alertEndpoints(playerId: string): Promise<string[]>;
}

export function newGame(): GameStarted {
  return {
    type: "GameStarted",
    gameId: randomUUID(),
    blackPlayerId: randomUUID(),
    whitePlayerId: randomUUID(),
    boardSize: 9,
  };
}

export async function startGameplayApi(now?: () => Date): Promise<GameplayApi> {
  const database = connectToDynamoDbLocal();
  const games = new GameStore(database, await createGamesTable(database), now);
  const subscriptions = new AlertSubscriptionStore(
    database,
    await createAlertSubscriptionsTable(database),
  );
  const app = createApp(games, await loadEngine(), subscriptions);
  const createGame = createGameStartHandler(games);

  async function send(
    method: ContractMethod,
    contractPath: string,
    path: string,
    claims: Record<string, string>,
    requestBody?: string,
  ): Promise<Reply> {
    const event = { requestContext: { authorizer: { jwt: { claims } } } };
    const response = await app.request(
      path,
      { method: method.toUpperCase(), body: requestBody },
      { event },
    );
    await assertMatchesContract(method, contractPath, response);
    return {
      status: response.status,
      body: (response.status === NO_CONTENT
        ? {}
        : await response.json()) as ReplyBody,
    };
  }

  const readGame = (gameId: string, claims: Record<string, string>) =>
    send("get", "/games/{gameId}", `/games/${gameId}`, claims);

  const submitMove = (
    kind: MoveKind,
    playerId: string,
    gameId: string,
    requestBody: string,
  ) =>
    send(
      "post",
      `/games/{gameId}/${kind}`,
      `/games/${gameId}/${kind}`,
      { playerId },
      requestBody,
    );

  const turnOnAlerts = (claims: Record<string, string>, requestBody: string) =>
    send("put", ALERT_PATH, ALERT_PATH, claims, requestBody);

  return {
    announceGame: (detail) =>
      createGame({ detail } as EventBridgeEvent<"GameStarted", GameStarted>),
    readGames: (playerId) => send("get", "/games", "/games", { playerId }),
    readGamesWithoutPlayerId: () => send("get", "/games", "/games", {}),
    readGame: (playerId, gameId) => readGame(gameId, { playerId }),
    readGameWithoutPlayerId: (gameId) => readGame(gameId, {}),
    placeStone: (playerId, gameId, moveNumber, point) =>
      submitMove(
        "placements",
        playerId,
        gameId,
        JSON.stringify({ moveNumber, point }),
      ),
    submitPlacement: (playerId, gameId, requestBody) =>
      submitMove("placements", playerId, gameId, requestBody),
    pass: (playerId, gameId, moveNumber) =>
      submitMove("passes", playerId, gameId, JSON.stringify({ moveNumber })),
    resign: (playerId, gameId, moveNumber) =>
      submitMove(
        "resignations",
        playerId,
        gameId,
        JSON.stringify({ moveNumber }),
      ),
    submitMove,
    turnOnAlerts: (playerId, requestBody) =>
      turnOnAlerts({ playerId }, requestBody),
    turnOnAlertsWithoutPlayerId: (requestBody) => turnOnAlerts({}, requestBody),
    turnOffAlerts: (playerId, query) =>
      send("delete", ALERT_PATH, `${ALERT_PATH}${query}`, { playerId }),
    alertEndpoints: async (playerId) =>
      (await subscriptions.listFor(playerId)).map(({ endpoint }) => endpoint),
  };
}
