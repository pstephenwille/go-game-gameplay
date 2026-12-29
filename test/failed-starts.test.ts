import { SQSClient } from "@aws-sdk/client-sqs";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createFailedStartKeeper } from "../src/failed-starts.ts";

const QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/1/FailedGameStarts";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("When a Game's start is set aside as a Failed Start", () => {
  test("it is kept unchanged in the queue of failed starts, so that the cause can be found", async () => {
    const sqs = new SQSClient({ region: "us-east-1" });
    const send = vi.spyOn(sqs, "send").mockImplementation(async () => ({}));

    await createFailedStartKeeper(sqs, QUEUE_URL)("the start");

    expect(send.mock.lastCall?.[0].input).toEqual({
      QueueUrl: QUEUE_URL,
      MessageBody: "the start",
    });
  });

  test("a queue that can't be reached is an error, so that the start isn't lost", async () => {
    const sqs = new SQSClient({ region: "us-east-1" });
    vi.spyOn(sqs, "send").mockImplementation(async () => {
      throw new Error("The queue doesn't answer");
    });

    await expect(
      createFailedStartKeeper(sqs, QUEUE_URL)("the start"),
    ).rejects.toThrow("The queue doesn't answer");
  });

  test("the function that creates Games doesn't run without knowing which queue that is", async () => {
    vi.stubEnv("GAMES_TABLE", "games");
    vi.stubEnv("FAILED_GAME_STARTS_URL", "");

    await expect(import("../src/lambda/create-game.ts")).rejects.toThrow(
      "The environment variable FAILED_GAME_STARTS_URL is not set",
    );
  });
});
