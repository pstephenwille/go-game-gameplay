import { GameplayProblem } from "./gameplay-problem.ts";

export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new GameplayProblem("malformed-request");
  }
}
