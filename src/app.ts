import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { Hono } from "hono";
import { colorOf } from "./game.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

interface Environment {
  Bindings: { event: APIGatewayProxyEventV2WithJWTAuthorizer };
  Variables: { playerId: string };
}

export function createApp(games: GameStore) {
  const app = new Hono<Environment>();

  app.use(async (context, next) => {
    const { claims } = context.env.event.requestContext.authorizer.jwt;
    if (!claims.playerId) throw new GameplayProblem("unauthenticated");
    context.set("playerId", String(claims.playerId));
    await next();
  });

  app.get("/games/:gameId", async (context) => {
    const game = await games.find(context.req.param("gameId"));
    if (!game) throw new GameplayProblem("game-not-found");
    if (!colorOf(game, context.get("playerId"))) {
      throw new GameplayProblem("not-your-game");
    }
    return context.json(game);
  });

  app.onError((error, context) => {
    if (!(error instanceof GameplayProblem)) throw error;
    const { status, code, message } = error;
    return context.json({ title: message, status, code }, status, {
      "content-type": "application/problem+json",
    });
  });

  return app;
}
