import { SendMessageCommand, type SQSClient } from "@aws-sdk/client-sqs";
import type { SetAsideFailedStart } from "./create-game.ts";

export function createFailedStartKeeper(
  sqs: SQSClient,
  queueUrl: string,
): SetAsideFailedStart {
  return async (gameStart) => {
    await sqs.send(
      new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: gameStart }),
    );
  };
}
