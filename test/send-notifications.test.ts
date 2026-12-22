import { marshall } from "@aws-sdk/util-dynamodb";
import { loadEngine } from "@pstephenwille/go-game-engine";
import type { DynamoDBRecord } from "aws-lambda";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { generateVAPIDKeys } from "web-push";
import type { GameRecord, Move } from "../src/game.ts";
import {
  type NotificationSubscription,
  NotificationSubscriptionStore,
} from "../src/notification-subscription-store.ts";
import { createPush } from "../src/push.ts";
import { createNotificationSender } from "../src/send-notifications.ts";
import { MOVE_MADE_AT, newGame } from "./support/gameplay-api.ts";
import { schemaProblems } from "./support/gameplay-contract.ts";
import {
  type FakePushService,
  startFakePushService,
} from "./support/push-service.ts";
import {
  connectToDynamoDbLocal,
  createNotificationSubscriptionsTable,
} from "./support/tables.ts";

const { gameId, blackPlayerId, whitePlayerId, boardSize, startedAt } =
  newGame();
const yourTurn = { type: "Notification", gameId, reason: "your-turn" };
const gameEnded = { type: "Notification", gameId, reason: "game-ended" };

const blackStone: Move = {
  type: "placement",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
  point: { column: 5, row: 5 },
};
const blackPass: Move = {
  type: "pass",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
};
const whitePass: Move = {
  type: "pass",
  moveNumber: 2,
  color: "white",
  madeAt: MOVE_MADE_AT,
};
const blackProposes: Move = {
  type: "dead-stone-proposal",
  moveNumber: 3,
  color: "black",
  madeAt: MOVE_MADE_AT,
  candidates: [],
};
const whiteAccepts: Move = {
  type: "acceptance",
  moveNumber: 4,
  color: "white",
  madeAt: MOVE_MADE_AT,
};
const blackStoneInTheCorner: Move = {
  type: "placement",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
  point: { column: 1, row: 1 },
};
const whiteStoneInTheCorner: Move = {
  type: "placement",
  moveNumber: 2,
  color: "white",
  madeAt: MOVE_MADE_AT,
  point: { column: 9, row: 9 },
};
/** Both Players place a Stone and pass, and White accepts Black's proposal but identifies Black's Stone. */
const whiteIdentifiesBlacksStone: Move[] = [
  blackStoneInTheCorner,
  whiteStoneInTheCorner,
  { type: "pass", moveNumber: 3, color: "black", madeAt: MOVE_MADE_AT },
  { type: "pass", moveNumber: 4, color: "white", madeAt: MOVE_MADE_AT },
  {
    type: "dead-stone-proposal",
    moveNumber: 5,
    color: "black",
    madeAt: MOVE_MADE_AT,
    candidates: [{ column: 9, row: 9 }],
  },
  {
    type: "acceptance",
    moveNumber: 6,
    color: "white",
    madeAt: MOVE_MADE_AT,
    candidates: [{ column: 1, row: 1 }],
  },
];
const blackResigns: Move = {
  type: "resignation",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
};

let pushService: FakePushService;
let subscriptions: NotificationSubscriptionStore;
let black: NotificationSubscription;
let white: NotificationSubscription;
let whitePhone: NotificationSubscription;
let send: (...records: DynamoDBRecord[]) => Promise<void>;

beforeEach(async () => {
  pushService = await startFakePushService();
  const database = connectToDynamoDbLocal();
  subscriptions = new NotificationSubscriptionStore(
    database,
    await createNotificationSubscriptionsTable(database),
  );
  black = pushService.newBrowser();
  white = pushService.newBrowser();
  whitePhone = pushService.newBrowser();
  await subscriptions.save(blackPlayerId, black);
  await subscriptions.save(whitePlayerId, white);
  await subscriptions.save(whitePlayerId, whitePhone);

  const push = createPush({
    subject: "https://go.example",
    ...generateVAPIDKeys(),
  });
  const sender = createNotificationSender(
    subscriptions,
    await loadEngine(),
    push,
  );
  send = (...Records) => sender({ Records });
});

afterEach(() => pushService.stop());

function image(...moves: Move[]) {
  const game: GameRecord = {
    gameId,
    blackPlayerId,
    whitePlayerId,
    boardSize,
    startedAt,
    moves,
  };
  return marshall(game) as NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];
}

function recorded(...moves: Move[]): DynamoDBRecord {
  return {
    dynamodb: {
      OldImage: image(...moves.slice(0, -1)),
      NewImage: image(...moves),
    },
  };
}

test("a Stone notifies all of the other Player's browsers", async () => {
  await send(recorded(blackStone));

  expect(pushService.received(white)).toEqual([yourTurn]);
  expect(pushService.received(whitePhone)).toEqual([yourTurn]);
  expect(pushService.received(black)).toEqual([]);
  expect(schemaProblems("notification", yourTurn)).toBe("");
});

test("a Pass that leaves the Game going notifies the other Player", async () => {
  await send(recorded(blackPass));

  expect(pushService.received(white)).toEqual([yourTurn]);
  expect(pushService.received(black)).toEqual([]);
});

test("a new Game notifies Black", async () => {
  await send({ dynamodb: { NewImage: image() } });

  expect(pushService.received(black)).toEqual([yourTurn]);
  expect(pushService.received(white)).toEqual([]);
});

test("a Resignation tells the other Player that the Game has ended", async () => {
  await send(recorded(blackResigns));

  expect(pushService.received(white)).toEqual([gameEnded]);
  expect(pushService.received(black)).toEqual([]);
  expect(schemaProblems("notification", gameEnded)).toBe("");
});

test("White's Pass after Black's tells Black it is their turn to propose", async () => {
  await send(recorded(blackPass, whitePass));

  expect(pushService.received(black)).toEqual([yourTurn]);
  expect(pushService.received(white)).toEqual([]);
});

test("a Dead Stone Proposal tells White it is their turn to answer", async () => {
  await send(recorded(blackPass, whitePass, blackProposes));

  expect(pushService.received(white)).toEqual([yourTurn]);
  expect(pushService.received(black)).toEqual([]);
});

test("an Acceptance tells Black that the Game has ended", async () => {
  await send(recorded(blackPass, whitePass, blackProposes, whiteAccepts));

  expect(pushService.received(black)).toEqual([gameEnded]);
  expect(pushService.received(white)).toEqual([]);
});

describe("After White accepts Black's proposal and identifies Black Stones", () => {
  test("Black is told it is their Turn to answer", async () => {
    await send(recorded(...whiteIdentifiesBlacksStone));

    expect(pushService.received(black)).toEqual([yourTurn]);
    expect(pushService.received(white)).toEqual([]);
  });

  test("Black's Acceptance tells White that the Game has ended", async () => {
    await send(
      recorded(...whiteIdentifiesBlacksStone, {
        type: "acceptance",
        moveNumber: 7,
        color: "black",
        madeAt: MOVE_MADE_AT,
      }),
    );

    expect(pushService.received(white)).toEqual([gameEnded]);
    expect(pushService.received(black)).toEqual([]);
  });

  test("Black's Dispute tells Black it is their Turn again", async () => {
    await send(
      recorded(...whiteIdentifiesBlacksStone, {
        type: "dispute",
        moveNumber: 7,
        color: "black",
        madeAt: MOVE_MADE_AT,
      }),
    );

    expect(pushService.received(black)).toEqual([yourTurn]);
    expect(pushService.received(white)).toEqual([]);
  });
});

test.each([
  ["deleted", { OldImage: image(blackStone) }],
  [
    "changed without a Move",
    { OldImage: image(blackStone), NewImage: image(blackStone) },
  ],
])("a Game that is %s notifies no one", async (_change, dynamodb) => {
  await send({ dynamodb });

  expect(pushService.received(black)).toEqual([]);
  expect(pushService.received(white)).toEqual([]);
});

test("a later Notification about a Game replaces one that is still waiting", async () => {
  await send(recorded(blackStone));

  expect(pushService.lastHeaders().topic).toBe(gameId.replaceAll("-", ""));
});

test.each([404, 410])(
  "a browser that answers %i is forgotten",
  async (status) => {
    pushService.answer(white, status);

    await send(recorded(blackStone));

    expect(pushService.received(whitePhone)).toEqual([yourTurn]);
    expect(await subscriptions.listFor(whitePlayerId)).toEqual([whitePhone]);
  },
);

test("a failed Notification still reaches the others, and is retried", async () => {
  pushService.answer(white, 503);

  await expect(send(recorded(blackStone))).rejects.toThrow(/503/);

  expect(pushService.received(whitePhone)).toEqual([yourTurn]);
  expect(await subscriptions.listFor(whitePlayerId)).toHaveLength(2);
});

test("a failed Notification does not hold up another Game change", async () => {
  pushService.answer(white, 503);

  await expect(
    send(recorded(blackStone), { dynamodb: { NewImage: image() } }),
  ).rejects.toThrow();

  expect(pushService.received(black)).toEqual([yourTurn]);
});
