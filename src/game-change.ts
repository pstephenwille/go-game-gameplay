import { unmarshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord } from "aws-lambda";
import type { Move } from "./game.ts";
import type { StoredGame } from "./game-store.ts";

type StreamImage = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

export interface GameChange {
  game: StoredGame;
  isNewGame: boolean;
  newMoves: Move[];
}

function readGame(image: StreamImage): StoredGame | undefined {
  return image && (unmarshall(image as never) as StoredGame);
}

export function readGameChange({
  dynamodb,
}: DynamoDBRecord): GameChange | undefined {
  const before = readGame(dynamodb?.OldImage);
  const game = readGame(dynamodb?.NewImage);
  if (!game) return undefined;
  return {
    game,
    isNewGame: !before,
    newMoves: game.moves.slice(before?.moves.length ?? 0),
  };
}
