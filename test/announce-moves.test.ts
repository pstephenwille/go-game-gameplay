import { randomUUID } from "node:crypto";
import { marshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord } from "aws-lambda";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createMoveAnnouncer } from "../src/announce-moves.ts";
import { ConnectionStore } from "../src/connection-store.ts";
import type { GameRecord, Move, Placement } from "../src/game.ts";
import {
  type FakeConnections,
  startFakeConnections,
} from "./support/connections.ts";
import { MOVE_MADE_AT, newGame } from "./support/gameplay-api.ts";
import { eventProblems } from "./support/gameplay-contract.ts";
import { connectToDynamoDbLocal, createTable } from "./support/tables.ts";

const BLACK = "black-connection";
const WHITE = "white-connection";
const WHITE_SECOND_TAB = "white-second-connection";
const OTHER_GAME = "other-game-connection";

const { gameId, blackPlayerId, whitePlayerId, boardSize, startedAt } =
  newGame();
const first: Placement = {
  type: "placement",
  moveNumber: 1,
  color: "black",
  madeAt: MOVE_MADE_AT,
  point: { column: 5, row: 5 },
};
const second: Placement = {
  type: "placement",
  moveNumber: 2,
  color: "white",
  madeAt: MOVE_MADE_AT,
  point: { column: 6, row: 5 },
};
const firstPlaced = { type: "StonePlaced", gameId, placement: first };
const secondPlaced = { type: "StonePlaced", gameId, placement: second };

let live: FakeConnections;
let announce: (...records: DynamoDBRecord[]) => Promise<void>;

beforeEach(async () => {
  live = await startFakeConnections();
  const database = connectToDynamoDbLocal();
  const connections = new ConnectionStore(
    database,
    await createTable(database, "gameId", "connectionId"),
  );
  for (const connectionId of [BLACK, WHITE, WHITE_SECOND_TAB]) {
    await connections.add(gameId, connectionId);
  }
  await connections.add(randomUUID(), OTHER_GAME);

  const announcer = createMoveAnnouncer(connections, live.client);
  announce = (...Records) => announcer({ Records });
});

afterEach(() => live.stop());

type Image = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

function image(...moves: Move[]): Image {
  const game: GameRecord = {
    gameId,
    blackPlayerId,
    whitePlayerId,
    boardSize,
    startedAt,
    moves,
  };
  return marshall(game) as Image;
}

const gameCreated: DynamoDBRecord = { dynamodb: { NewImage: image() } };
const blackPlaced: DynamoDBRecord = {
  dynamodb: { OldImage: image(), NewImage: image(first) },
};
const whitePlaced: DynamoDBRecord = {
  dynamodb: { OldImage: image(first), NewImage: image(first, second) },
};
const gameDeleted: DynamoDBRecord = { dynamodb: { OldImage: image(first) } };

test("a Stone is announced to every connection to its Game", async () => {
  await announce(blackPlaced);

  expect(live.received(BLACK)).toEqual([firstPlaced]);
  expect(live.received(WHITE)).toEqual([firstPlaced]);
  expect(live.received(WHITE_SECOND_TAB)).toEqual([firstPlaced]);
  expect(eventProblems(firstPlaced)).toBe("");
});

test("only the new Stone is announced, in order", async () => {
  await announce(blackPlaced, whitePlaced);

  expect(live.received(BLACK)).toEqual([firstPlaced, secondPlaced]);
});

test("connections to another Game receive nothing", async () => {
  await announce(blackPlaced);

  expect(live.received(OTHER_GAME)).toEqual([]);
});

test.each([
  ["created", gameCreated],
  ["deleted", gameDeleted],
])("a %s Game announces nothing", async (_change, record) => {
  await announce(record);

  expect(live.received(BLACK)).toEqual([]);
});

test("a closed connection does not stop the others", async () => {
  live.close(BLACK);

  await announce(blackPlaced);

  expect(live.received(WHITE)).toEqual([firstPlaced]);
});

test("a failed push still reaches the others, and is retried", async () => {
  live.break(BLACK);

  await expect(announce(blackPlaced)).rejects.toThrow();

  expect(live.received(WHITE)).toEqual([firstPlaced]);
});

test.each([
  ["PlayerPassed", "pass"],
  ["PlayerResigned", "resignation"],
] as const)("%s is announced to both Players", async (type, kind) => {
  const move: Move = {
    type: kind,
    moveNumber: 1,
    color: "black",
    madeAt: MOVE_MADE_AT,
  };
  const event = { type, gameId, [kind]: move };

  await announce({ dynamodb: { OldImage: image(), NewImage: image(move) } });

  expect(live.received(BLACK)).toEqual([event]);
  expect(live.received(WHITE)).toEqual([event]);
  expect(eventProblems(event)).toBe("");
});

const BOTH_PASSED: Move[] = [
  { type: "pass", moveNumber: 1, color: "black", madeAt: MOVE_MADE_AT },
  { type: "pass", moveNumber: 2, color: "white", madeAt: MOVE_MADE_AT },
];
const PROPOSAL: Move = {
  type: "dead-stone-proposal",
  moveNumber: 3,
  color: "black",
  madeAt: MOVE_MADE_AT,
  candidates: [{ column: 9, row: 9 }],
};

test.each([
  ["DeadStonesProposed", "proposal", BOTH_PASSED, PROPOSAL],
  [
    "CandidatesAccepted",
    "acceptance",
    [...BOTH_PASSED, PROPOSAL],
    { type: "acceptance", moveNumber: 4, color: "white", madeAt: MOVE_MADE_AT },
  ],
  [
    "CandidatesAccepted",
    "acceptance",
    [...BOTH_PASSED, PROPOSAL],
    {
      type: "acceptance",
      moveNumber: 4,
      color: "white",
      madeAt: MOVE_MADE_AT,
      candidates: [{ column: 1, row: 1 }],
    },
  ],
  [
    "CandidatesDisputed",
    "dispute",
    [...BOTH_PASSED, PROPOSAL],
    { type: "dispute", moveNumber: 4, color: "white", madeAt: MOVE_MADE_AT },
  ],
] as const)(
  "%s is announced to both Players",
  async (type, property, earlier, move) => {
    const event = { type, gameId, [property]: move };

    await announce({
      dynamodb: {
        OldImage: image(...earlier),
        NewImage: image(...earlier, move as Move),
      },
    });

    expect(live.received(BLACK)).toEqual([event]);
    expect(live.received(WHITE)).toEqual([event]);
    expect(eventProblems(event)).toBe("");
  },
);
