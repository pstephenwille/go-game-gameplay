import { loadEngine } from "@pstephenwille/go-game-engine";
import { createPush } from "../push.ts";
import { createNotificationSender } from "../send-notifications.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openNotificationSubscriptions } from "./stores.ts";

export const handler = createNotificationSender(
  openNotificationSubscriptions(),
  await loadEngine(),
  createPush({
    subject: requiredEnvironment("SITE_URL"),
    publicKey: requiredEnvironment("NOTIFICATION_PUBLIC_KEY"),
    privateKey: requiredEnvironment("NOTIFICATION_PRIVATE_KEY"),
  }),
);
