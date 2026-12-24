import { generateVAPIDKeys } from "web-push";
import {
  type NotificationSubscription,
  NotificationSubscriptionStore,
} from "../../src/notification-subscription-store.ts";
import { createPlayerNotifier } from "../../src/notify-player.ts";
import { createPush } from "../../src/push.ts";
import { startFakePushService } from "./push-service.ts";
import {
  connectToDynamoDbLocal,
  createNotificationSubscriptionsTable,
} from "./tables.ts";

export async function startNotifying() {
  const pushService = await startFakePushService();
  const database = connectToDynamoDbLocal();
  const subscriptions = new NotificationSubscriptionStore(
    database,
    await createNotificationSubscriptionsTable(database),
  );
  const push = createPush({
    subject: "https://go.example",
    ...generateVAPIDKeys(),
  });
  return {
    pushService,
    subscriptions,
    notifyPlayer: createPlayerNotifier(subscriptions, push),
    async addBrowser(playerId: string): Promise<NotificationSubscription> {
      const browser = pushService.newBrowser();
      await subscriptions.save(playerId, browser);
      return browser;
    },
  };
}
