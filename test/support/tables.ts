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
