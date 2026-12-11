import { loadEngine } from "@pstephenwille/go-game-engine";
import { handle } from "hono/aws-lambda";
import { createApp } from "../app.ts";
import { openGames, openNotificationSubscriptions } from "./stores.ts";

const startedAt = performance.now();
const engine = await loadEngine();
const engineLoadMilliseconds = performance.now() - startedAt;
console.log(JSON.stringify({ engineLoadMilliseconds }));

export const handler = handle(
  createApp(openGames(), engine, openNotificationSubscriptions()),
);
