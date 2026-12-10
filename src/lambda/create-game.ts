import { createGameStartHandler } from "../create-game.ts";
import { openGames } from "./stores.ts";

export const handler = createGameStartHandler(openGames());
