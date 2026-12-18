import nextMoveSchema from "@pstephenwille/go-game-domain/contracts/gameplay/schemas/next-move-request.schema.json" with {
  type: "json",
};
import pointSchema from "@pstephenwille/go-game-domain/contracts/gameplay/schemas/point.schema.json" with {
  type: "json",
};
import { Ajv2020 } from "ajv/dist/2020.js";
import type { Point } from "./game.ts";
import { GameplayProblem } from "./gameplay-problem.ts";
import { parseJson } from "./parse-json.ts";

export interface PlacementRequest {
  moveNumber: number;
  point: Point;
}

export interface NextMoveRequest {
  moveNumber: number;
}

export interface DeadStoneProposalRequest {
  moveNumber: number;
  candidates: Point[];
}

export interface AcceptanceRequest {
  moveNumber: number;
  candidates?: Point[];
}

const ajv = new Ajv2020();

const isNextMoveRequest = ajv.compile<NextMoveRequest>(nextMoveSchema);

const isPlacementRequest = ajv.compile<PlacementRequest>({
  type: "object",
  required: ["moveNumber", "point"],
  additionalProperties: false,
  properties: {
    moveNumber: { type: "integer", minimum: 1 },
    point: pointSchema,
  },
});

const isDeadStoneProposalRequest = ajv.compile<DeadStoneProposalRequest>({
  type: "object",
  required: ["moveNumber", "candidates"],
  additionalProperties: false,
  properties: {
    moveNumber: { type: "integer", minimum: 1 },
    candidates: { type: "array", uniqueItems: true, items: pointSchema },
  },
});

const isAcceptanceRequest = ajv.compile<AcceptanceRequest>({
  type: "object",
  required: ["moveNumber"],
  additionalProperties: false,
  properties: {
    moveNumber: { type: "integer", minimum: 1 },
    candidates: { type: "array", uniqueItems: true, items: pointSchema },
  },
});

export function parseAcceptanceRequest(body: string): AcceptanceRequest {
  const request = parseJson(body);
  if (!isAcceptanceRequest(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

export function parseDeadStoneProposalRequest(
  body: string,
): DeadStoneProposalRequest {
  const request = parseJson(body);
  if (!isDeadStoneProposalRequest(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

export function parsePlacementRequest(body: string): PlacementRequest {
  const request = parseJson(body);
  if (!isPlacementRequest(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

export function parseNextMoveRequest(body: string): NextMoveRequest {
  const request = parseJson(body);
  if (!isNextMoveRequest(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}
