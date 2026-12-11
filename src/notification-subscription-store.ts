import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  type DynamoDBDocumentClient,
  PutCommand,
  paginateQuery,
} from "@aws-sdk/lib-dynamodb";

const PLAYER_INDEX = "Player";

export interface NotificationSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export class NotificationSubscriptionStore {
  readonly #database: DynamoDBDocumentClient;
  readonly #tableName: string;

  constructor(database: DynamoDBDocumentClient, tableName: string) {
    this.#database = database;
    this.#tableName = tableName;
  }

  /** Keyed by endpoint alone, so a shared browser belongs to only one Player. */
  async save(
    playerId: string,
    subscription: NotificationSubscription,
  ): Promise<void> {
    await this.#database.send(
      new PutCommand({
        TableName: this.#tableName,
        Item: { ...subscription, playerId },
      }),
    );
  }

  async remove(playerId: string, endpoint: string): Promise<void> {
    try {
      await this.#database.send(
        new DeleteCommand({
          TableName: this.#tableName,
          Key: { endpoint },
          ConditionExpression: "playerId = :playerId",
          ExpressionAttributeValues: { ":playerId": playerId },
        }),
      );
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
    }
  }

  async listFor(playerId: string): Promise<NotificationSubscription[]> {
    const subscriptions: NotificationSubscription[] = [];
    const pages = paginateQuery(
      { client: this.#database },
      {
        TableName: this.#tableName,
        IndexName: PLAYER_INDEX,
        KeyConditionExpression: "playerId = :playerId",
        ExpressionAttributeValues: { ":playerId": playerId },
      },
    );
    for await (const { Items = [] } of pages) {
      for (const { endpoint, keys } of Items) {
        subscriptions.push({ endpoint, keys });
      }
    }
    return subscriptions;
  }
}
