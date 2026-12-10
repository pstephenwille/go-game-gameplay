import {
  type DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

const LONGEST_CONNECTION_SECONDS = 2 * 60 * 60;

export interface Connection {
  gameId: string;
  connectionId: string;
  expiresAt: number;
}

export class ConnectionStore {
  readonly #database: DynamoDBDocumentClient;
  readonly #tableName: string;
  readonly #now: () => Date;

  constructor(
    database: DynamoDBDocumentClient,
    tableName: string,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#tableName = tableName;
    this.#now = now;
  }

  async add(gameId: string, connectionId: string): Promise<void> {
    const openedAt = Math.floor(this.#now().getTime() / 1000);
    const connection: Connection = {
      gameId,
      connectionId,
      expiresAt: openedAt + LONGEST_CONNECTION_SECONDS,
    };
    await this.#database.send(
      new PutCommand({ TableName: this.#tableName, Item: connection }),
    );
  }

  async listFor(gameId: string): Promise<Connection[]> {
    const { Items = [] } = await this.#database.send(
      new QueryCommand({
        TableName: this.#tableName,
        KeyConditionExpression: "gameId = :gameId",
        ExpressionAttributeValues: { ":gameId": gameId },
        ConsistentRead: true,
      }),
    );
    return Items as Connection[];
  }
}
