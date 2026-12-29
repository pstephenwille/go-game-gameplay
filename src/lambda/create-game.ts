import { SQSClient } from "@aws-sdk/client-sqs";
import { createGameStartHandler } from "../create-game.ts";
import { createFailedStartKeeper } from "../failed-starts.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openGames } from "./stores.ts";

export const handler = createGameStartHandler(
  openGames(),
  createFailedStartKeeper(
    new SQSClient(),
    requiredEnvironment("FAILED_GAME_STARTS_URL"),
  ),
);
