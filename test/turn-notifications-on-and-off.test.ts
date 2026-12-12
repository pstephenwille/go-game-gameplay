import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, expect, test } from "vitest";
import { type GameplayApi, startGameplayApi } from "./support/gameplay-api.ts";
import { newSubscription } from "./support/notification-subscriptions.ts";

const NO_CONTENT = { status: 204, body: {} };

let api: GameplayApi;
let playerId: string;

beforeAll(async () => {
  api = await startGameplayApi();
});

beforeEach(() => {
  playerId = randomUUID();
});

async function turnOnNotifications(
  inBrowser = newSubscription(),
): Promise<string> {
  await api.turnOnNotifications(playerId, JSON.stringify(inBrowser));
  return inBrowser.endpoint;
}

function naming(endpoint: string): string {
  return `?${new URLSearchParams({ endpoint })}`;
}

test("Notifications turned on in a browser go to it", async () => {
  const browser = newSubscription();

  const reply = await api.turnOnNotifications(
    playerId,
    JSON.stringify(browser),
  );

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.notificationEndpoints(playerId)).toEqual([browser.endpoint]);
});

test("turning Notifications on twice changes nothing", async () => {
  const browser = newSubscription();
  await turnOnNotifications(browser);

  await turnOnNotifications(browser);

  expect(await api.notificationEndpoints(playerId)).toEqual([browser.endpoint]);
});

test("Notifications turned off in one browser still go to another", async () => {
  const work = await turnOnNotifications();
  const home = await turnOnNotifications();

  const reply = await api.turnOffNotifications(playerId, naming(work));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.notificationEndpoints(playerId)).toEqual([home]);
});

test("Notifications that are already off can be turned off", async () => {
  const { endpoint } = newSubscription();

  const reply = await api.turnOffNotifications(playerId, naming(endpoint));

  expect(reply).toEqual(NO_CONTENT);
});

test("a shared browser gets only the Notifications of the last Player to turn them on", async () => {
  const browser = newSubscription();
  await turnOnNotifications(browser);
  const secondPlayerId = randomUUID();

  await api.turnOnNotifications(secondPlayerId, JSON.stringify(browser));

  expect(await api.notificationEndpoints(playerId)).toEqual([]);
  expect(await api.notificationEndpoints(secondPlayerId)).toEqual([
    browser.endpoint,
  ]);
});

test("a Player cannot turn off Notifications in another Player's browser", async () => {
  const endpoint = await turnOnNotifications();

  const reply = await api.turnOffNotifications(randomUUID(), naming(endpoint));

  expect(reply).toEqual(NO_CONTENT);
  expect(await api.notificationEndpoints(playerId)).toEqual([endpoint]);
});

test.each([
  ["Vivaldi's push service", "https://jmt17.google.com/fcm/send"],
  [
    "Firefox's push service",
    "https://updates.push.services.mozilla.com/wpush/v2",
  ],
  ["Safari's push service", "https://web.push.apple.com"],
  ["Edge's push service", "https://wns2-par02p.notify.windows.com/w"],
])(
  "a browser using %s can turn Notifications on",
  async (_browser, pushService) => {
    const browser = newSubscription(pushService);

    const reply = await api.turnOnNotifications(
      playerId,
      JSON.stringify(browser),
    );

    expect(reply).toEqual(NO_CONTENT);
    expect(await api.notificationEndpoints(playerId)).toEqual([
      browser.endpoint,
    ]);
  },
);

test.each([
  [
    "a push service without encryption",
    newSubscription("http://fcm.googleapis.com"),
  ],
  ["no keys", { endpoint: newSubscription().endpoint }],
  [
    "an address that is no push service",
    newSubscription("https://example.com"),
  ],
  [
    "an address that only looks like a push service",
    newSubscription("https://fcm.googleapis.com.example.com"),
  ],
  [
    "an address that hides another host",
    newSubscription("https://fcm.googleapis.com@example.com"),
  ],
])("a browser with %s is refused", async (_fault, subscription) => {
  const reply = await api.turnOnNotifications(
    playerId,
    JSON.stringify(subscription),
  );

  expect(reply).toMatchObject({
    status: 400,
    body: { code: "malformed-request" },
  });
  expect(await api.notificationEndpoints(playerId)).toEqual([]);
});

test("turning Notifications off must name a browser", async () => {
  const reply = await api.turnOffNotifications(playerId, "");

  expect(reply).toMatchObject({
    status: 400,
    body: { code: "malformed-request" },
  });
});

test("a request without a Player id is unauthenticated", async () => {
  const reply = await api.turnOnNotificationsWithoutPlayerId(
    JSON.stringify(newSubscription()),
  );

  expect(reply).toMatchObject({
    status: 401,
    body: { code: "unauthenticated" },
  });
});
