import alertSubscriptionSchema from "@pstephenwille/go-game-domain/contracts/gameplay/schemas/alert-subscription.schema.json" with {
  type: "json",
};
import { Ajv2020 } from "ajv/dist/2020.js";
import type { AlertSubscription } from "./alert-subscription-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";
import { parseJson } from "./parse-json.ts";

const isAlertSubscription = new Ajv2020().compile<AlertSubscription>(
  alertSubscriptionSchema,
);

export function parseAlertSubscription(body: string): AlertSubscription {
  const request = parseJson(body);
  if (!isAlertSubscription(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

export function parseEndpoint(endpoint: string | undefined): string {
  if (!endpoint) throw new GameplayProblem("malformed-request");
  return endpoint;
}
