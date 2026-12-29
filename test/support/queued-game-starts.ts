import type { SQSEvent } from "aws-lambda";
import type { GameStarted } from "../../src/game.ts";

/** What the queue delivers: EventBridge's whole event as text, with the start inside. */
export function queued(...gameStarts: GameStarted[]): SQSEvent {
  return {
    Records: gameStarts.map((gameStarted) => ({
      body: JSON.stringify({
        source: "go-game.players",
        "detail-type": gameStarted.type,
        detail: gameStarted,
      }),
    })),
  } as SQSEvent;
}
