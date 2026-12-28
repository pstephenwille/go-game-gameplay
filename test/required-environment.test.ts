import { afterEach, describe, expect, test, vi } from "vitest";
import { requiredEnvironment } from "../src/lambda/required-environment.ts";

afterEach(() => vi.unstubAllEnvs());

describe("A setting the service needs", () => {
  test("is read from the environment", () => {
    vi.stubEnv("GAMES_TABLE", "games");

    expect(requiredEnvironment("GAMES_TABLE")).toBe("games");
  });

  test.each([
    ["missing", undefined],
    ["empty", ""],
  ])(
    "stops the service when it is %s, and the error names it",
    (_fault, value) => {
      vi.stubEnv("GAMES_TABLE", value);

      expect(() => requiredEnvironment("GAMES_TABLE")).toThrow(/GAMES_TABLE/);
    },
  );
});
