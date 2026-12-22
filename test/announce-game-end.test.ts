import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord } from "aws-lambda";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createGameEndAnnouncer } from "../src/announce-game-end.ts";
import type { GameRecord } from "../src/game.ts";
import { type FakeEventBus, startFakeEventBus } from "./support/event-bus.ts";
import { MOVE_MADE_AT, newGame } from "./support/gameplay-api.ts";
import { schemaProblems } from "./support/gameplay-contract.ts";

const EVENT_BUS_NAME = "gameplay-events";

const { type: _gameStarted, ...started } = newGame();
const inPlay: GameRecord = { ...started, moves: [] };
const ended: GameRecord = {
  ...inPlay,
  moves: [
    {
      type: "resignation",
      moveNumber: 1,
      color: "black",
      madeAt: MOVE_MADE_AT,
    },
  ],
  winner: "white",
};

let eventBus: FakeEventBus;
let announce: (record: DynamoDBRecord) => Promise<void>;

beforeEach(async () => {
  eventBus = await startFakeEventBus();
  const announcer = createGameEndAnnouncer(eventBus.client, EVENT_BUS_NAME);
  announce = (record) => announcer({ Records: [record] });
});

afterEach(() => eventBus.stop());

type Image = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

/** Stored Games also hold when they were last played, which the Game Record leaves out. */
function storedImage(game: GameRecord): Image {
  const stored = { ...game, lastPlayedAt: MOVE_MADE_AT };
  return marshall(stored, {
    removeUndefinedValues: true,
  }) as Record<string, AttributeValue> as Image;
}

const gameStart: DynamoDBRecord = {
  eventName: "INSERT",
  dynamodb: { NewImage: storedImage(inPlay) },
};
const endingMove: DynamoDBRecord = {
  eventName: "MODIFY",
  dynamodb: { OldImage: storedImage(inPlay), NewImage: storedImage(ended) },
};
const laterEditOfAnEndedGame: DynamoDBRecord = {
  eventName: "MODIFY",
  dynamodb: { OldImage: storedImage(ended), NewImage: storedImage(ended) },
};

test("the Move that ends a Game announces its finished Game Record", async () => {
  await announce(endingMove);

  expect(eventBus.sentEvents).toHaveLength(1);
  const [event] = eventBus.sentEvents;
  expect(event).toMatchObject({
    EventBusName: EVENT_BUS_NAME,
    Source: "go-game.gameplay",
    DetailType: "GameEnded",
  });
  const detail = JSON.parse(event.Detail);
  expect(schemaProblems("game-ended", detail)).toBe("");
  expect(detail).toEqual({ type: "GameEnded", gameRecord: ended });
});

test.each([
  ["Game start", gameStart],
  ["later edit of an ended Game", laterEditOfAnEndedGame],
])("a %s announces nothing", async (_change, record) => {
  await announce(record);

  expect(eventBus.sentEvents).toEqual([]);
});

test("a rejected event fails, so that the stream retries it", async () => {
  eventBus.rejectEvents();

  await expect(announce(endingMove)).rejects.toThrow(/ThrottlingException/);
});
