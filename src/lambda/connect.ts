import { createConnectHandler } from "../connect.ts";
import { openConnections, openGames } from "./stores.ts";

export const handler = createConnectHandler(openGames(), openConnections());
