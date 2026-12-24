import { loadEngine } from "@pstephenwille/go-game-engine";
import { createNotificationSender } from "../send-notifications.ts";
import { openPlayerNotifier } from "./notifier.ts";

export const handler = createNotificationSender(
  openPlayerNotifier(),
  await loadEngine(),
);
