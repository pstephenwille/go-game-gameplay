import { loadEngine } from "@pstephenwille/go-game-engine";
import { createPush } from "../push.ts";
import { createAlertSender } from "../send-alerts.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openAlertSubscriptions } from "./stores.ts";

export const handler = createAlertSender(
  openAlertSubscriptions(),
  await loadEngine(),
  createPush({
    subject: requiredEnvironment("SITE_URL"),
    publicKey: requiredEnvironment("ALERT_PUBLIC_KEY"),
    privateKey: requiredEnvironment("ALERT_PRIVATE_KEY"),
  }),
);
