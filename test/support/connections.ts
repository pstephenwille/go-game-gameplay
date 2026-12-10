import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { ApiGatewayManagementApiClient } from "@aws-sdk/client-apigatewaymanagementapi";

interface Failure {
  status: number;
  errorType: string;
}

const GONE: Failure = { status: 410, errorType: "GoneException" };
const BROKEN: Failure = {
  status: 500,
  errorType: "InternalServerErrorException",
};

export interface FakeConnections {
  client: ApiGatewayManagementApiClient;
  received(connectionId: string): unknown[];
  close(connectionId: string): void;
  break(connectionId: string): void;
  stop(): void;
}

export async function startFakeConnections(): Promise<FakeConnections> {
  const messages = new Map<string, unknown[]>();
  const failures = new Map<string, Failure>();
  const received = (connectionId: string) => messages.get(connectionId) ?? [];

  const server = createServer(async (request, response) => {
    const connectionId = request.url?.split("/").at(-1) ?? "";
    const message: unknown = JSON.parse(await text(request));
    const failure = failures.get(connectionId);
    if (failure) {
      response.writeHead(failure.status, {
        "x-amzn-errortype": failure.errorType,
      });
    } else {
      messages.set(connectionId, [...received(connectionId), message]);
    }
    response.end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("The fake connections have no port");
  }

  return {
    client: new ApiGatewayManagementApiClient({
      endpoint: `http://localhost:${address.port}`,
      region: "us-east-1",
      credentials: { accessKeyId: "local", secretAccessKey: "local" },
      maxAttempts: 1,
    }),
    received,
    close: (connectionId) => failures.set(connectionId, GONE),
    break: (connectionId) => failures.set(connectionId, BROKEN),
    stop: () => server.close(),
  };
}
