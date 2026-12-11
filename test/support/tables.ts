import { randomUUID } from "node:crypto";
import { CreateTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { inject } from "vitest";

export function connectToDynamoDbLocal(): DynamoDBDocumentClient {
  return DynamoDBDocumentClient.from(
    new DynamoDBClient({
      endpoint: inject("dynamoDbEndpoint"),
      region: "us-east-1",
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
    }),
  );
}

export async function createTable(
  database: DynamoDBDocumentClient,
  ...keyNames: string[]
): Promise<string> {
  const tableName = `test-${randomUUID()}`;
  await database.send(
    new CreateTableCommand({
      TableName: tableName,
      AttributeDefinitions: keyNames.map((keyName) => ({
        AttributeName: keyName,
        AttributeType: "S",
      })),
      KeySchema: keyNames.map((keyName, position) => ({
        AttributeName: keyName,
        KeyType: position === 0 ? "HASH" : "RANGE",
      })),
      BillingMode: "PAY_PER_REQUEST",
    }),
  );
  return tableName;
}

interface TableIndex {
  indexName: string;
  keyName: string;
}

const PLAYER_INDEXES: TableIndex[] = [
  { indexName: "BlackPlayer", keyName: "blackPlayerId" },
  { indexName: "WhitePlayer", keyName: "whitePlayerId" },
];

export function createGamesTable(
  database: DynamoDBDocumentClient,
): Promise<string> {
  return createIndexedTable(database, "gameId", PLAYER_INDEXES);
}

export function createNotificationSubscriptionsTable(
  database: DynamoDBDocumentClient,
): Promise<string> {
  return createIndexedTable(database, "endpoint", [
    { indexName: "Player", keyName: "playerId" },
  ]);
}

async function createIndexedTable(
  database: DynamoDBDocumentClient,
  primaryKeyName: string,
  indexes: TableIndex[],
): Promise<string> {
  const tableName = `test-${randomUUID()}`;
  const keyNames = [primaryKeyName, ...indexes.map(({ keyName }) => keyName)];
  await database.send(
    new CreateTableCommand({
      TableName: tableName,
      AttributeDefinitions: keyNames.map((keyName) => ({
        AttributeName: keyName,
        AttributeType: "S",
      })),
      KeySchema: [{ AttributeName: primaryKeyName, KeyType: "HASH" }],
      GlobalSecondaryIndexes: indexes.map(({ indexName, keyName }) => ({
        IndexName: indexName,
        KeySchema: [{ AttributeName: keyName, KeyType: "HASH" }],
        Projection: { ProjectionType: "ALL" },
      })),
      BillingMode: "PAY_PER_REQUEST",
    }),
  );
  return tableName;
}
