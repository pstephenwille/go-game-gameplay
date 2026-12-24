import type { NotificationSubscriptionStore } from "./notification-subscription-store.ts";
import type { Notification, Push } from "./push.ts";
import { settleAll } from "./settle-all.ts";

export type NotifyPlayer = (
  playerId: string,
  notification: Notification,
) => Promise<void>;

export function createPlayerNotifier(
  subscriptions: NotificationSubscriptionStore,
  push: Push,
): NotifyPlayer {
  return async (playerId, notification) => {
    const browsers = await subscriptions.listFor(playerId);
    await settleAll(
      browsers.map(async (browser) => {
        const outcome = await push(browser, notification);
        if (outcome === "gone") {
          await subscriptions.remove(playerId, browser.endpoint);
        }
      }),
    );
  };
}
