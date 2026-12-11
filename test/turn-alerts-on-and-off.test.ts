import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { newSubscription } from "./support/alert-subscriptions.ts";
import { type GameplayApi, startGameplayApi } from "./support/gameplay-api.ts";

const NO_CONTENT = { status: 204, body: {} };

let api: GameplayApi;
let playerId: string;

beforeAll(async () => {
  api = await startGameplayApi();
});

beforeEach(() => {
  playerId = randomUUID();
});

async function turnOnAlerts(inBrowser = newSubscription()): Promise<string> {
  await api.turnOnAlerts(playerId, JSON.stringify(inBrowser));
  return inBrowser.endpoint;
}

function naming(endpoint: string): string {
  return `?${new URLSearchParams({ endpoint })}`;
}

test("Alerts turned on in a browser go to it", async () => {
  const browser = newSubscription();

  const reply = await api.turnOnAlerts(playerId, JSON.stringify(browser));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.alertEndpoints(playerId)).toEqual([browser.endpoint]);
});

test("turning Alerts on twice changes nothing", async () => {
  const browser = newSubscription();
  await turnOnAlerts(browser);

  await turnOnAlerts(browser);

  expect(await api.alertEndpoints(playerId)).toEqual([browser.endpoint]);
});

test("Alerts turned off in one browser still go to another", async () => {
  const work = await turnOnAlerts();
  const home = await turnOnAlerts();

  const reply = await api.turnOffAlerts(playerId, naming(work));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.alertEndpoints(playerId)).toEqual([home]);
});

test("Alerts that are already off can be turned off", async () => {
  const { endpoint } = newSubscription();

  const reply = await api.turnOffAlerts(playerId, naming(endpoint));

  expect(reply).toEqual(NO_CONTENT);
});

test("a shared browser gets only the Alerts of the last Player to turn them on", async () => {
  const browser = newSubscription();
  await turnOnAlerts(browser);
  const secondPlayerId = randomUUID();

  await api.turnOnAlerts(secondPlayerId, JSON.stringify(browser));

  expect(await api.alertEndpoints(playerId)).toEqual([]);
  expect(await api.alertEndpoints(secondPlayerId)).toEqual([browser.endpoint]);
});

test("a Player cannot turn off Alerts in another Player's browser", async () => {
  const endpoint = await turnOnAlerts();

  const reply = await api.turnOffAlerts(randomUUID(), naming(endpoint));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.alertEndpoints(playerId)).toEqual([endpoint]);
});

test.each([
  ["Vivaldi's push service", "https://jmt17.google.com/fcm/send"],
  ["a push service Gameplay has never seen", "https://push.example.com"],
])("a browser using %s can turn Alerts on", async (_browser, pushService) => {
  const browser = newSubscription(pushService);

  const reply = await api.turnOnAlerts(playerId, JSON.stringify(browser));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.alertEndpoints(playerId)).toEqual([browser.endpoint]);
});

test.each([
  [
    "a push service without encryption",
    newSubscription("http://fcm.googleapis.com"),
  ],
  ["no keys", { endpoint: newSubscription().endpoint }],
])("a browser with %s is refused", async (_fault, subscription) => {
  const reply = await api.turnOnAlerts(playerId, JSON.stringify(subscription));

  expect(reply).toMatchObject({
    status: 400,
    body: { code: "malformed-request" },
  });
  expect(await api.alertEndpoints(playerId)).toEqual([]);
});

test("turning Alerts off must name a browser", async () => {
  const reply = await api.turnOffAlerts(playerId, "");

  expect(reply).toMatchObject({
    status: 400,
    body: { code: "malformed-request" },
  });
});

test("a request without a Player id is unauthenticated", async () => {
  const reply = await api.turnOnAlertsWithoutPlayerId(
    JSON.stringify(newSubscription()),
  );

  expect(reply).toMatchObject({
    status: 401,
    body: { code: "unauthenticated" },
  });
});
