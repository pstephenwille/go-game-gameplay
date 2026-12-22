import { EventBridgeClient } from "@aws-sdk/client-eventbridge";
import { createGameEndAnnouncer } from "../announce-game-end.ts";
import { requiredEnvironment } from "./required-environment.ts";

export const handler = createGameEndAnnouncer(
  new EventBridgeClient(),
  requiredEnvironment("EVENT_BUS_NAME"),
);
