import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import type { GameRecord } from "./game.ts";

export class GameStore {
  readonly #database: DynamoDBDocumentClient;
  readonly #tableName: string;

  constructor(database: DynamoDBDocumentClient, tableName: string) {
    this.#database = database;
    this.#tableName = tableName;
  }

  async add(game: GameRecord): Promise<void> {
    await this.#database.send(
      new PutCommand({ TableName: this.#tableName, Item: game }),
    );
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
}
