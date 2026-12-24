import { randomUUID } from "node:crypto";
import type { EventBridgeEvent } from "aws-lambda";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { NotificationSubscription } from "../src/notification-subscription-store.ts";
import {
  createRematchNotifier,
  type RematchEvent,
} from "../src/notify-about-rematch.ts";
import {
  playersEventProblems,
  schemaProblems,
} from "./support/gameplay-contract.ts";
import { startNotifying } from "./support/notified-players.ts";
import type { FakePushService } from "./support/push-service.ts";

const endedGameId = randomUUID();
const newGameId = randomUUID();
const creatorPlayerId = randomUUID();
const opponentPlayerId = randomUUID();
const players = { endedGameId, creatorPlayerId, opponentPlayerId };
const offered = { type: "RematchOffered", ...players } as const;
const accepted = {
  type: "RematchAccepted",
  ...players,
  gameId: newGameId,
} as const;
const declined = { type: "RematchDeclined", ...players } as const;

const aboutEndedGame = { type: "Notification", gameId: endedGameId };

let pushService: FakePushService;
let creator: NotificationSubscription;
let opponent: NotificationSubscription;
let receive: (event: RematchEvent) => Promise<void>;

beforeEach(async () => {
  const notifying = await startNotifying();
  pushService = notifying.pushService;
  creator = await notifying.addBrowser(creatorPlayerId);
  opponent = await notifying.addBrowser(opponentPlayerId);
  const notifyAboutRematch = createRematchNotifier(notifying.notifyPlayer);
  receive = (detail) =>
    notifyAboutRematch({ detail } as EventBridgeEvent<string, RematchEvent>);
});

afterEach(() => pushService.stop());

describe("When a Player offers a Rematch", () => {
  test("their Opponent gets a Notification that names them", async () => {
    const event = { ...offered, creatorPlayerName: "Ana.Torres" };
    expect(playersEventProblems("rematch-offered", event)).toBe("");

    await receive(event);

    const notification = {
      ...aboutEndedGame,
      reason: "rematch-offered",
      opponentPlayerName: "Ana.Torres",
    };
    expect(pushService.received(opponent)).toEqual([notification]);
    expect(schemaProblems("notification", notification)).toBe("");
  });

  test("they get none themselves", async () => {
    await receive(offered);

    expect(pushService.received(creator)).toEqual([]);
  });

  test("the Notification leaves out a Player Name they don't have", async () => {
    await receive(offered);

    expect(pushService.received(opponent)).toEqual([
      { ...aboutEndedGame, reason: "rematch-offered" },
    ]);
  });
});

describe("When the Opponent accepts a Rematch", () => {
  test("the Player who offered it gets a Notification with the new Game", async () => {
    const event = { ...accepted, opponentPlayerName: "Ben.Okafor" };
    expect(playersEventProblems("rematch-accepted", event)).toBe("");

    await receive(event);

    const notification = {
      ...aboutEndedGame,
      reason: "rematch-accepted",
      opponentPlayerName: "Ben.Okafor",
      newGameId,
    };
    expect(pushService.received(creator)).toEqual([notification]);
    expect(schemaProblems("notification", notification)).toBe("");
  });

  test("the Opponent gets none", async () => {
    await receive(accepted);

    expect(pushService.received(opponent)).toEqual([]);
  });

  test("the Notification can't replace one from the new Game while both wait", async () => {
    await receive(accepted);

    expect(pushService.lastHeaders().topic).toBe(
      endedGameId.replaceAll("-", ""),
    );
  });
});

describe("When the Opponent declines a Rematch", () => {
  test("the Player who offered it gets a Notification that names the Opponent", async () => {
    const event = { ...declined, opponentPlayerName: "Ben.Okafor" };
    expect(playersEventProblems("rematch-declined", event)).toBe("");

    await receive(event);

    const notification = {
      ...aboutEndedGame,
      reason: "rematch-declined",
      opponentPlayerName: "Ben.Okafor",
    };
    expect(pushService.received(creator)).toEqual([notification]);
    expect(schemaProblems("notification", notification)).toBe("");
  });

  test("the Opponent gets none", async () => {
    await receive(declined);

    expect(pushService.received(opponent)).toEqual([]);
  });
});
