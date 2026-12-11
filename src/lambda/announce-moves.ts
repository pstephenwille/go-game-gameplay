import { ApiGatewayManagementApiClient } from "@aws-sdk/client-apigatewaymanagementapi";
import { createMoveAnnouncer } from "../announce-moves.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openConnections } from "./stores.ts";

export const handler = createMoveAnnouncer(
  openConnections(),
  new ApiGatewayManagementApiClient({
    endpoint: requiredEnvironment("WEBSOCKET_ENDPOINT"),
  }),
);
