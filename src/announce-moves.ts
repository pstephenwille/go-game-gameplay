import {
  type ApiGatewayManagementApiClient,
  GoneException,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";
import type { DynamoDBStreamEvent } from "aws-lambda";
import type { ConnectionStore } from "./connection-store.ts";
import type { Move } from "./game.ts";
import { readGameChange } from "./game-change.ts";

function describeMove(gameId: string, move: Move): string {
  switch (move.type) {
    case "placement":
      return JSON.stringify({ type: "StonePlaced", gameId, placement: move });
    case "pass":
      return JSON.stringify({ type: "PlayerPassed", gameId, pass: move });
    case "resignation":
      return JSON.stringify({
        type: "PlayerResigned",
        gameId,
        resignation: move,
      });
    case "dead-stone-proposal":
      return JSON.stringify({
        type: "DeadStonesProposed",
        gameId,
        proposal: move,
      });
    case "acceptance":
      return JSON.stringify({
        type: "CandidatesAccepted",
        gameId,
        acceptance: move,
      });
    case "dispute":
      return JSON.stringify({
        type: "CandidatesDisputed",
        gameId,
        dispute: move,
      });
  }
}

export function createMoveAnnouncer(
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
    for (const record of Records) {
      const change = readGameChange(record);
      if (!change) continue;
      const { gameId } = change.game;
      for (const move of change.newMoves) {
        await sendToAll(gameId, describeMove(gameId, move));
      }
    }
  };
}
