import { createECDH, randomBytes, randomUUID } from "node:crypto";
import type { AlertSubscription } from "../../src/alert-subscription-store.ts";

export const CHROME_PUSH_SERVICE = "https://fcm.googleapis.com/fcm/send";

export function newSubscription(
  pushService = CHROME_PUSH_SERVICE,
): AlertSubscription {
  const browserKeys = createECDH("prime256v1");
  return {
    endpoint: `${pushService}/${randomUUID()}`,
    keys: {
      p256dh: browserKeys.generateKeys("base64url"),
      auth: randomBytes(16).toString("base64url"),
    },
  };
}
