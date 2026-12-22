import {
  type EventBridgeClient,
  PutEventsCommand,
} from "@aws-sdk/client-eventbridge";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord, DynamoDBStreamEvent } from "aws-lambda";
import type { GameRecord } from "./game.ts";

const EVENT_SOURCE = "go-game.gameplay";
const GAME_ENDED = "GameEnded";

type StreamImage = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

interface StoredGame extends GameRecord {
  lastPlayedAt: string;
}

function readStoredGame(image: StreamImage): StoredGame | undefined {
  return image && (unmarshall(image as never) as StoredGame);
}

/** A Game's Winner is recorded with the Move that ended it, so the first image with one is its Game End. */
function newlyEnded(record: DynamoDBRecord): GameRecord | undefined {
  const before = readStoredGame(record.dynamodb?.OldImage);
  const after = readStoredGame(record.dynamodb?.NewImage);
  if (!after?.winner || before?.winner) return undefined;
  const { lastPlayedAt: _lastPlayedAt, ...gameRecord } = after;
  return gameRecord;
}

export function createGameEndAnnouncer(
  eventBridge: EventBridgeClient,
  eventBusName: string,
) {
  async function announce(gameRecord: GameRecord): Promise<void> {
    const { FailedEntryCount, Entries } = await eventBridge.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: eventBusName,
            Source: EVENT_SOURCE,
            DetailType: GAME_ENDED,
            Detail: JSON.stringify({ type: GAME_ENDED, gameRecord }),
          },
        ],
      }),
    );
    if (FailedEntryCount) {
      throw new Error(
        `Could not announce the end of game ${gameRecord.gameId}: ${Entries?.[0]?.ErrorCode}`,
      );
    }
  }

  return async ({ Records }: DynamoDBStreamEvent): Promise<void> => {
    for (const record of Records) {
      const gameRecord = newlyEnded(record);
      if (gameRecord) await announce(gameRecord);
    }
  };
}
