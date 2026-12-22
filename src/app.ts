import type { Engine } from "@pstephenwille/go-game-engine";
import type { APIGatewayProxyEventV2WithJWTAuthorizer } from "aws-lambda";
import { Hono } from "hono";
import { findSeat, type Seat } from "./find-seat.ts";
import type { GameStore } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";
import { makeMove } from "./make-move.ts";
import {
  parseAcceptanceRequest,
  parseDeadStoneProposalRequest,
  parseNextMoveRequest,
  parsePlacementRequest,
} from "./move-request.ts";
import {
  parseEndpoint,
  parseNotificationSubscription,
} from "./notification-request.ts";
import type { NotificationSubscriptionStore } from "./notification-subscription-store.ts";

const MOVES_WITHOUT_STONES = [
  ["passes", "pass"],
  ["resignations", "resignation"],
  ["disputes", "dispute"],
] as const;

interface Environment {
  Bindings: { event: APIGatewayProxyEventV2WithJWTAuthorizer };
  Variables: { playerId: string };
}

export function createApp(
  games: GameStore,
  engine: Engine,
  subscriptions: NotificationSubscriptionStore,
  now: () => Date = () => new Date(),
) {
  const app = new Hono<Environment>();
  const timeOfMove = () => now().toISOString();

  app.use(async (context, next) => {
    const { claims } = context.env.event.requestContext.authorizer.jwt;
    if (!claims.playerId) throw new GameplayProblem("unauthenticated");
    context.set("playerId", String(claims.playerId));
    await next();
  });

  app.get("/games", async (context) =>
    context.json({ games: await games.listFor(context.get("playerId")) }),
  );

  app.get("/games/:gameId", async (context) => {
    const { game } = await findSeat(
      games,
      context.req.param("gameId"),
      context.get("playerId"),
    );
    return context.json(game);
  });

  const seatOf = (gameId: string, playerId: string): Promise<Seat> =>
    findSeat(games, gameId, playerId);

  app.post("/games/:gameId/placements", async (context) => {
    const { moveNumber, point } = parsePlacementRequest(
      await context.req.text(),
    );
    const seat = await seatOf(
      context.req.param("gameId"),
      context.get("playerId"),
    );
    const placement = {
      type: "placement",
      moveNumber,
      color: seat.color,
      point,
      madeAt: timeOfMove(),
    } as const;
    return context.json(await makeMove(games, engine, seat, placement), 201);
  });

  app.post("/games/:gameId/dead-stone-proposals", async (context) => {
    const { moveNumber, candidates } = parseDeadStoneProposalRequest(
      await context.req.text(),
    );
    const seat = await seatOf(
      context.req.param("gameId"),
      context.get("playerId"),
    );
    const proposal = {
      type: "dead-stone-proposal",
      moveNumber,
      color: seat.color,
      candidates,
      madeAt: timeOfMove(),
    } as const;
    return context.json(await makeMove(games, engine, seat, proposal), 201);
  });

  app.post("/games/:gameId/acceptances", async (context) => {
    const { moveNumber, candidates = [] } = parseAcceptanceRequest(
      await context.req.text(),
    );
    const seat = await seatOf(
      context.req.param("gameId"),
      context.get("playerId"),
    );
    const acceptance = {
      type: "acceptance",
      moveNumber,
      color: seat.color,
      ...(candidates.length > 0 && { candidates }),
      madeAt: timeOfMove(),
    } as const;
    return context.json(await makeMove(games, engine, seat, acceptance), 201);
  });

  for (const [path, type] of MOVES_WITHOUT_STONES) {
    app.post(`/games/:gameId/${path}`, async (context) => {
      const { moveNumber } = parseNextMoveRequest(await context.req.text());
      const seat = await seatOf(
        context.req.param("gameId"),
        context.get("playerId"),
      );
      const move = {
        type,
        moveNumber,
        color: seat.color,
        madeAt: timeOfMove(),
      };
      return context.json(await makeMove(games, engine, seat, move), 201);
    });
  }

  app.put("/notification-subscription", async (context) => {
    const subscription = parseNotificationSubscription(
      await context.req.text(),
    );
    await subscriptions.save(context.get("playerId"), subscription);
    return context.body(null, 204);
  });

  app.delete("/notification-subscription", async (context) => {
    const endpoint = parseEndpoint(context.req.query("endpoint"));
    await subscriptions.remove(context.get("playerId"), endpoint);
    return context.body(null, 204);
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
