/**
 * Browsers can't set headers on a WebSocket, so a Player's identity token is
 * part of the address they connect to. Listing what is logged, instead of
 * using SST's default, keeps an SST upgrade from adding the address.
 */
export const LIVE_UPDATES_ACCESS_LOG_FORMAT = JSON.stringify({
  requestTime: "$context.requestTime",
  requestId: "$context.requestId",
  eventType: "$context.eventType",
  routeKey: "$context.routeKey",
  status: "$context.status",
  integrationRequestId: "$context.awsEndpointRequestId",
  integrationStatus: "$context.integrationStatus",
  integrationLatency: "$context.integrationLatency",
  integrationServiceStatus: "$context.integration.integrationStatus",
  ip: "$context.identity.sourceIp",
  userAgent: "$context.identity.userAgent",
  connectedAt: "$context.connectedAt",
  connectionId: "$context.connectionId",
});
