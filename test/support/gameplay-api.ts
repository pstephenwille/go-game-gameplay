import { randomUUID } from "node:crypto";
import { loadEngine } from "@pstephenwille/go-game-engine";
import { createApp } from "../../src/app.ts";
import { createGameStartHandler } from "../../src/create-game.ts";
import type {
  Color,
  GameRecord,
  GameStarted,
  Move,
  Point,
  Scores,
} from "../../src/game.ts";
import { GameStore } from "../../src/game-store.ts";
import { NotificationSubscriptionStore } from "../../src/notification-subscription-store.ts";
import {
  assertMatchesContract,
  type ContractMethod,
} from "./gameplay-contract.ts";
import { queued } from "./queued-game-starts.ts";
import {
  connectToDynamoDbLocal,
  createGamesTable,
  createNotificationSubscriptionsTable,
} from "./tables.ts";

const NO_CONTENT = 204;
export const GAME_STARTED_AT = "2026-12-22T09:00:00.000Z";
/** Unless a test sets the clock, every Move is made at this one time. */
export const MOVE_MADE_AT = "2026-12-22T09:00:30.000Z";
const NOTIFICATION_PATH = "/notification-subscription";

interface ListedGame {
  game: GameRecord;
  lastPlayedAt: string;
}

interface ReplyBody {
  games?: ListedGame[];
  code?: string;
  moves?: Move[];
  winner?: Color;
  scores?: Scores;
}

export type MoveKind =
  | "placements"
  | "passes"
  | "resignations"
  | "dead-stone-proposals"
  | "acceptances"
  | "disputes";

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
  proposeDeadStones(
    playerId: string,
    gameId: string,
    moveNumber: number,
    candidates: Point[],
  ): Promise<Reply>;
  accept(playerId: string, gameId: string, moveNumber: number): Promise<Reply>;
  acceptIdentifying(
    playerId: string,
    gameId: string,
    moveNumber: number,
    candidates: Point[],
  ): Promise<Reply>;
  dispute(playerId: string, gameId: string, moveNumber: number): Promise<Reply>;
  submitMove(
    kind: MoveKind,
    playerId: string,
    gameId: string,
    requestBody: string,
  ): Promise<Reply>;
  turnOnNotifications(playerId: string, requestBody: string): Promise<Reply>;
  turnOnNotificationsWithoutPlayerId(requestBody: string): Promise<Reply>;
  turnOffNotifications(playerId: string, query: string): Promise<Reply>;
  notificationEndpoints(playerId: string): Promise<string[]>;
}

export function newGame(): GameStarted {
  return {
    type: "GameStarted",
    gameId: randomUUID(),
    blackPlayerId: randomUUID(),
    whitePlayerId: randomUUID(),
    boardSize: 9,
    startedAt: GAME_STARTED_AT,
  };
}

export async function startGameplayApi(
  now = () => new Date(MOVE_MADE_AT),
): Promise<GameplayApi> {
  const database = connectToDynamoDbLocal();
  const games = new GameStore(database, await createGamesTable(database), now);
  const subscriptions = new NotificationSubscriptionStore(
    database,
    await createNotificationSubscriptionsTable(database),
  );
  const app = createApp(games, await loadEngine(), subscriptions, now);
  const createGames = createGameStartHandler(
    games,
    async (gameStart) => {
      throw new Error(`A test's Game started too long ago: ${gameStart}`);
    },
    () => new Date(GAME_STARTED_AT),
  );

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

  const turnOnNotifications = (
    claims: Record<string, string>,
    requestBody: string,
  ) => send("put", NOTIFICATION_PATH, NOTIFICATION_PATH, claims, requestBody);

  return {
    announceGame: (gameStarted) => createGames(queued(gameStarted)),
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
    proposeDeadStones: (playerId, gameId, moveNumber, candidates) =>
      submitMove(
        "dead-stone-proposals",
        playerId,
        gameId,
        JSON.stringify({ moveNumber, candidates }),
      ),
    accept: (playerId, gameId, moveNumber) =>
      submitMove(
        "acceptances",
        playerId,
        gameId,
        JSON.stringify({ moveNumber }),
      ),
    acceptIdentifying: (playerId, gameId, moveNumber, candidates) =>
      submitMove(
        "acceptances",
        playerId,
        gameId,
        JSON.stringify({ moveNumber, candidates }),
      ),
    dispute: (playerId, gameId, moveNumber) =>
      submitMove("disputes", playerId, gameId, JSON.stringify({ moveNumber })),
    submitMove,
    turnOnNotifications: (playerId, requestBody) =>
      turnOnNotifications({ playerId }, requestBody),
    turnOnNotificationsWithoutPlayerId: (requestBody) =>
      turnOnNotifications({}, requestBody),
    turnOffNotifications: (playerId, query) =>
      send("delete", NOTIFICATION_PATH, `${NOTIFICATION_PATH}${query}`, {
        playerId,
      }),
    notificationEndpoints: async (playerId) =>
      (await subscriptions.listFor(playerId)).map(({ endpoint }) => endpoint),
  };
}
