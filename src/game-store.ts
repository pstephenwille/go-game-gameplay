import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { GameRecord, Placement } from "./game.ts";

export class GameStore {
  readonly #database: DynamoDBDocumentClient;
  readonly #tableName: string;

  constructor(database: DynamoDBDocumentClient, tableName: string) {
    this.#database = database;
    this.#tableName = tableName;
  }

  async addIfNew(game: GameRecord): Promise<void> {
    try {
      await this.#database.send(
        new PutCommand({
          TableName: this.#tableName,
          Item: game,
          ConditionExpression: "attribute_not_exists(gameId)",
        }),
      );
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
    }
  }

  async find(gameId: string): Promise<GameRecord | undefined> {
    const { Item } = await this.#database.send(
      new GetCommand({
        TableName: this.#tableName,
        Key: { gameId },
        ConsistentRead: true,
      }),
    );
    return Item as GameRecord | undefined;
  }

  async recordIfNext(gameId: string, placement: Placement): Promise<boolean> {
    try {
      await this.#database.send(
        new UpdateCommand({
          TableName: this.#tableName,
          Key: { gameId },
          UpdateExpression: "SET moves = list_append(moves, :placements)",
          ConditionExpression: "size(moves) = :earlierMoves",
          ExpressionAttributeValues: {
            ":placements": [placement],
            ":earlierMoves": placement.moveNumber - 1,
          },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }
}
