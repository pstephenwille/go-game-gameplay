import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { Placement } from "../src/game.ts";
import { eventProblems } from "../test/support/gameplay-contract.ts";
import { newSubscription } from "../test/support/notification-subscriptions.ts";
import { type SignedInAccount, TemporaryAccounts } from "./accounts.ts";
import {
  BOARD_SIZE,
  type DeployedGame,
  placeStone,
  readGame,
  readGameIds,
  startGame,
  turnOffNotifications,
  turnOnNotifications,
} from "./deployed-game.ts";
import { type Deployment, findDeployment } from "./deployment.ts";
import { connect } from "./live-connection.ts";
import {
  deleteNotificationSubscription,
  hasNotificationSubscription,
} from "./test-records.ts";

const LISTING_PATIENCE = { timeout: 10_000, interval: 500 };
const NOTIFICATION_PATIENCE = { timeout: 30_000, interval: 500 };
const unknownBrowsers = [newSubscription(), newSubscription()];
const CENTER = { column: 5, row: 5 };
const CORNER = { column: 1, row: 1 };

let deployment: Deployment;
let accounts: TemporaryAccounts;
let stranger: SignedInAccount;
let game: DeployedGame;

beforeAll(async () => {
  deployment = await findDeployment();
  accounts = new TemporaryAccounts(
    deployment.userPoolId,
    deployment.testClientId,
  );
  const creator = await accounts.create();
  const friend = await accounts.create();
  stranger = await accounts.create();
  game = await startGame(
    deployment,
    creator.identityToken,
    friend.identityToken,
  );
});

afterAll(async () => {
  for (const { endpoint } of unknownBrowsers) {
    await deleteNotificationSubscription(endpoint);
  }
  await accounts?.deleteAll();
});

test("the Game is on its Challenge's Board Size", async () => {
  const response = await readGame(deployment, game.gameId, game.blackToken);

  expect(await response.json()).toMatchObject({ boardSize: BOARD_SIZE });
});

function forge(token: string): string {
  const [header, payload] = token.split(".");
  return [header, payload, "Zm9yZ2Vk"].join(".");
}

test("a request without a token is rejected", async () => {
  expect((await readGame(deployment, game.gameId)).status).toBe(401);
});

test("a request with an access token is unauthenticated", async () => {
  const response = await readGame(
    deployment,
    game.gameId,
    stranger.accessToken,
  );

  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({ code: "unauthenticated" });
});

test("a Game is listed for both of its Players, and no one else", async () => {
  const { gameId, blackToken, whiteToken } = game;

  for (const token of [blackToken, whiteToken]) {
    await expect
      .poll(() => readGameIds(deployment, token), LISTING_PATIENCE)
      .toEqual([gameId]);
  }
  expect(await readGameIds(deployment, stranger.identityToken)).toEqual([]);
});

test("only a Game's Players can connect to it, with a real token", async () => {
  const { gameId, blackToken } = game;

  const refused = [
    { gameId },
    { gameId, token: forge(blackToken) },
    { gameId, token: stranger.identityToken },
    { gameId, token: stranger.accessToken },
    { gameId: randomUUID(), token: blackToken },
  ];

  for (const credentials of refused) {
    await expect(
      connect(deployment, credentials as Record<string, string>),
    ).rejects.toThrow(/refused/);
  }
});

test("a Player turns Notifications on and off in a browser", async () => {
  const [browser] = unknownBrowsers;
  const { identityToken } = stranger;

  await turnOnNotifications(deployment, identityToken, browser);
  expect(await hasNotificationSubscription(browser.endpoint)).toBe(true);

  await turnOffNotifications(deployment, identityToken, browser);
  expect(await hasNotificationSubscription(browser.endpoint)).toBe(false);
});

test("Black's Stone reaches both connected Players", async () => {
  const { gameId, blackToken, whiteToken } = game;
  const black = await connect(deployment, { gameId, token: blackToken });
  const white = await connect(deployment, { gameId, token: whiteToken });

  const response = await placeStone(deployment, gameId, blackToken, 1, CENTER);
  expect(response.status).toBe(201);
  const recorded = (await response.json()) as Placement;

  const { event } = await white.stone(1);
  expect(eventProblems(event)).toBe("");
  expect(event).toEqual({
    type: "StonePlaced",
    gameId,
    placement: {
      type: "placement",
      moveNumber: 1,
      color: "black",
      point: CENTER,
      madeAt: recorded.madeAt,
    },
  });
  expect((await black.stone(1)).event).toEqual(event);
  black.close();
  white.close();
});

test("a Notification is sent, so a browser that its push service doesn't know is forgotten", async () => {
  const [, browser] = unknownBrowsers;
  const { gameId, blackToken, whiteToken } = game;
  await turnOnNotifications(deployment, blackToken, browser);
  expect(await hasNotificationSubscription(browser.endpoint)).toBe(true);

  await placeStone(deployment, gameId, whiteToken, 2, CORNER);

  await expect
    .poll(
      () => hasNotificationSubscription(browser.endpoint),
      NOTIFICATION_PATIENCE,
    )
    .toBe(false);
});
