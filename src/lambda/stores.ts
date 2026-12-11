import { AlertSubscriptionStore } from "../alert-subscription-store.ts";
import { ConnectionStore } from "../connection-store.ts";
import { GameStore } from "../game-store.ts";
import { database } from "./database.ts";
import { requiredEnvironment } from "./required-environment.ts";

export function openGames(): GameStore {
  return new GameStore(database, requiredEnvironment("GAMES_TABLE"));
}

export function openConnections(): ConnectionStore {
  return new ConnectionStore(
    database,
    requiredEnvironment("CONNECTIONS_TABLE"),
  );
}

export function openAlertSubscriptions(): AlertSubscriptionStore {
  return new AlertSubscriptionStore(
    database,
    requiredEnvironment("ALERT_SUBSCRIPTIONS_TABLE"),
  );
}
