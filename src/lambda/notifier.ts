import { createPlayerNotifier, type NotifyPlayer } from "../notify-player.ts";
import { createPush } from "../push.ts";
import { requiredEnvironment } from "./required-environment.ts";
import { openNotificationSubscriptions } from "./stores.ts";

export function openPlayerNotifier(): NotifyPlayer {
  return createPlayerNotifier(
    openNotificationSubscriptions(),
    createPush({
      subject: requiredEnvironment("SITE_URL"),
      publicKey: requiredEnvironment("NOTIFICATION_PUBLIC_KEY"),
      privateKey: requiredEnvironment("NOTIFICATION_PRIVATE_KEY"),
    }),
  );
}
