import {
  type ApiGatewayManagementApiClient,
  GoneException,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord, DynamoDBStreamEvent } from "aws-lambda";
import type { ConnectionStore } from "./connection-store.ts";
import type { GameRecord, Placement } from "./game.ts";

type StreamImage = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

function readGame(image: StreamImage): GameRecord | undefined {
  return image && (unmarshall(image as never) as GameRecord);
}

function describeStone(gameId: string, placement: Placement): string {
  return JSON.stringify({ type: "StonePlaced", gameId, placement });
}

function newStones(
  before: GameRecord | undefined,
  after: GameRecord,
): Placement[] {
  return after.moves.slice(before?.moves.length ?? 0);
}

export function createStoneAnnouncer(
  connections: ConnectionStore,
  gateway: ApiGatewayManagementApiClient,
) {
  async function send(connectionId: string, message: string): Promise<void> {
    try {
      await gateway.send(
        new PostToConnectionCommand({
          ConnectionId: connectionId,
          Data: message,
        }),
      );
    } catch (error) {
      if (!(error instanceof GoneException)) throw error;
    }
  }

  async function sendToAll(gameId: string, message: string): Promise<void> {
    const recipients = await connections.listFor(gameId);
    const outcomes = await Promise.allSettled(
      recipients.map(({ connectionId }) => send(connectionId, message)),
    );
    const failure = outcomes.find((outcome) => outcome.status === "rejected");
    if (failure) throw failure.reason;
  }

  return async ({ Records }: DynamoDBStreamEvent): Promise<void> => {
    for (const { dynamodb } of Records) {
      const before = readGame(dynamodb?.OldImage);
      const after = readGame(dynamodb?.NewImage);
      if (!after) continue;
      for (const placement of newStones(before, after)) {
        await sendToAll(after.gameId, describeStone(after.gameId, placement));
      }
    }
  };
}
