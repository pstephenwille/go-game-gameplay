import { generateRequestDetails } from "web-push";
import type { NotificationSubscription } from "./notification-subscription-store.ts";

const LONGEST_WAIT_MILLISECONDS = 5000;
const GONE_STATUSES = [404, 410];

export interface Notification {
  type: "Notification";
  gameId: string;
  reason:
    | "your-turn"
    | "game-ended"
    | "rematch-offered"
    | "rematch-accepted"
    | "rematch-declined";
  opponentPlayerName?: string;
  newGameId?: string;
}

export interface SigningKey {
  subject: string;
  publicKey: string;
  privateKey: string;
}

export type Push = (
  subscription: NotificationSubscription,
  notification: Notification,
) => Promise<"sent" | "gone">;

/** A push service keeps only the newest waiting message of each topic. */
function topicOf({ gameId }: Notification): string {
  return gameId.replaceAll("-", "");
}

export function createPush(vapidDetails: SigningKey): Push {
  return async (subscription, notification) => {
    const { endpoint, method, headers, body } = generateRequestDetails(
      subscription,
      JSON.stringify(notification),
      { vapidDetails, topic: topicOf(notification), urgency: "high" },
    );
    const response = await fetch(endpoint, {
      method,
      headers: Object.entries(headers).map(([name, value]) => [
        name,
        String(value),
      ]),
      body: new Uint8Array(body),
      redirect: "error",
      signal: AbortSignal.timeout(LONGEST_WAIT_MILLISECONDS),
    });
    if (GONE_STATUSES.includes(response.status)) return "gone";
    if (!response.ok) {
      throw new Error(
        `The push service at ${new URL(endpoint).host} answered ${response.status}`,
      );
    }
    return "sent";
  };
}
