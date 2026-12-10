import { ApiGatewayManagementApiClient } from "@aws-sdk/client-apigatewaymanagementapi";
import { createStoneAnnouncer } from "../announce-stones.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openConnections } from "./stores.ts";

export const handler = createStoneAnnouncer(
  openConnections(),
  new ApiGatewayManagementApiClient({
    endpoint: requiredEnvironment("WEBSOCKET_ENDPOINT"),
  }),
);
