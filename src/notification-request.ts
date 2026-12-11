import notificationSubscriptionSchema from "@pstephenwille/go-game-domain/contracts/gameplay/schemas/notification-subscription.schema.json" with {
  type: "json",
};
import { Ajv2020 } from "ajv/dist/2020.js";
import { GameplayProblem } from "./gameplay-problem.ts";
import type { NotificationSubscription } from "./notification-subscription-store.ts";
import { parseJson } from "./parse-json.ts";

const isNotificationSubscription =
  new Ajv2020().compile<NotificationSubscription>(
    notificationSubscriptionSchema,
  );

export function parseNotificationSubscription(
  body: string,
): NotificationSubscription {
  const request = parseJson(body);
  if (!isNotificationSubscription(request)) {
    throw new GameplayProblem("malformed-request");
  }
  return request;
}

export function parseEndpoint(endpoint: string | undefined): string {
  if (!endpoint) throw new GameplayProblem("malformed-request");
  return endpoint;
}
