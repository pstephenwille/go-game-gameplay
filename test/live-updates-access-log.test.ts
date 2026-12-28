import { describe, expect, test } from "vitest";
import { LIVE_UPDATES_ACCESS_LOG_FORMAT } from "../infra/live-updates-access-log.ts";

const loggedDetails: Record<string, string> = JSON.parse(
  LIVE_UPDATES_ACCESS_LOG_FORMAT,
);

describe("The access log of connections to a Game, whose address holds the Player's identity token", () => {
  test("says when each connection was made, whether it worked, and who made it", () => {
    expect(loggedDetails).toMatchObject({
      requestTime: "$context.requestTime",
      eventType: "$context.eventType",
      status: "$context.status",
      ip: "$context.identity.sourceIp",
      connectionId: "$context.connectionId",
    });
  });

  test.each([
    ["the identity token", /token/i],
    ["the query string, which holds the token", /query/i],
    ["the address, which holds the query string", /path|uri|url/i],
    ["what the sign-in check found in the token", /authorizer|claims/i],
  ])("never records %s", (_secret, variableName) => {
    const loggedVariables = Object.values(loggedDetails).join(" ");

    expect(loggedVariables).not.toMatch(variableName);
  });
});
