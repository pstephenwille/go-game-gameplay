import pointSchema from "@pstephenwille/go-game-domain/contracts/gameplay/schemas/point.schema.json" with {
  type: "json",
};
import { Ajv2020 } from "ajv/dist/2020.js";
import type { Point } from "./game.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

export interface PlacementRequest {
  moveNumber: number;
  point: Point;
}

const isPlacementRequest = new Ajv2020().compile<PlacementRequest>({
  type: "object",
  required: ["moveNumber", "point"],
  additionalProperties: false,
  properties: {
    moveNumber: { type: "integer", minimum: 1 },
    point: pointSchema,
  },
});

export function parsePlacementRequest(body: string): PlacementRequest {
  const request = parseJson(body);
  if (!isPlacementRequest(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new GameplayProblem("malformed-request");
  }
}
