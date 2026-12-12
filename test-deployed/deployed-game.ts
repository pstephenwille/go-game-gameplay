import { setTimeout as wait } from "node:timers/promises";
import type { Placement, Point } from "../src/game.ts";
import type { PlayedGame } from "../src/game-store.ts";
import type { NotificationSubscription } from "../src/notification-subscription-store.ts";
import type { Deployment } from "./deployment.ts";

const CREATION_ATTEMPTS = 60;
const CREATION_POLL_MILLISECONDS = 1000;

export interface DeployedGame {
  gameId: string;
  blackToken: string;
  whiteToken: string;
}

interface PlayersReply {
  challengeId: string;
  gameId: string;
  color: string;
}

function request(
  method: "GET" | "POST" | "PUT" | "DELETE",
  url: string,
  token?: string,
  body?: object,
): Promise<Response> {
  const headers = new Headers();
  if (token) headers.set("authorization", `Bearer ${token}`);
  return fetch(url, { method, headers, body: body && JSON.stringify(body) });
}

/** Larger than 9×9, so every deployed run proves a larger Board reaches Gameplay. */
export const BOARD_SIZE = 19;

async function challenge(
  url: string,
  token: string,
  body?: object,
): Promise<PlayersReply> {
  const response = await request("POST", url, token, body);
  if (!response.ok) throw new Error(`Players answered ${response.status}`);
  return (await response.json()) as PlayersReply;
}

export function readGame(
  { apiUrl }: Deployment,
  gameId: string,
  token?: string,
): Promise<Response> {
  return request("GET", `${apiUrl}/games/${gameId}`, token);
}

export async function readGameIds(
  { apiUrl }: Deployment,
  token: string,
): Promise<string[]> {
  const response = await request("GET", `${apiUrl}/games`, token);
  if (!response.ok) throw new Error(`Gameplay answered ${response.status}`);
  const { games } = (await response.json()) as { games: PlayedGame[] };
  return games.map(({ game }) => game.gameId);
}

export function placeStone(
  { apiUrl }: Deployment,
  gameId: string,
  token: string,
  moveNumber: number,
  point: Point,
): Promise<Response> {
  const url = `${apiUrl}/games/${gameId}/placements`;
  return request("POST", url, token, { moveNumber, point });
}

export function turnOnNotifications(
  { apiUrl }: Deployment,
  token: string,
  subscription: NotificationSubscription,
): Promise<Response> {
  return request(
    "PUT",
    `${apiUrl}/notification-subscription`,
    token,
    subscription,
  );
}

export function turnOffNotifications(
  { apiUrl }: Deployment,
  token: string,
  { endpoint }: NotificationSubscription,
): Promise<Response> {
  const query = new URLSearchParams({ endpoint });
  return request(
    "DELETE",
    `${apiUrl}/notification-subscription?${query}`,
    token,
  );
}

async function waitUntilCreated(
  deployment: Deployment,
  gameId: string,
  token: string,
): Promise<void> {
  for (let attempt = 0; attempt < CREATION_ATTEMPTS; attempt += 1) {
    if ((await readGame(deployment, gameId, token)).ok) return;
    await wait(CREATION_POLL_MILLISECONDS);
  }
  throw new Error(`Game ${gameId} was never created`);
}

export async function startGame(
  deployment: Deployment,
  creatorToken: string,
  friendToken: string,
): Promise<DeployedGame> {
  const challengesUrl = `${deployment.playersApiUrl}/challenges`;
  const { challengeId } = await challenge(challengesUrl, creatorToken, {
    boardSize: BOARD_SIZE,
  });
  const { gameId, color } = await challenge(
    `${challengesUrl}/${challengeId}/acceptance`,
    friendToken,
  );
  await waitUntilCreated(deployment, gameId, friendToken);
  return color === "black"
    ? { gameId, blackToken: friendToken, whiteToken: creatorToken }
    : { gameId, blackToken: creatorToken, whiteToken: friendToken };
}

export interface StonePlaced {
  type: "StonePlaced";
  gameId: string;
  placement: Placement;
}
