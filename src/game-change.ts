import { unmarshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBRecord } from "aws-lambda";
import type { GameRecord, Move } from "./game.ts";

type StreamImage = NonNullable<DynamoDBRecord["dynamodb"]>["NewImage"];

export interface GameChange {
  game: GameRecord;
  isNewGame: boolean;
  newMoves: Move[];
}

function readGame(image: StreamImage): GameRecord | undefined {
  return image && (unmarshall(image as never) as GameRecord);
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
