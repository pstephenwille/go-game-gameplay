import type { Engine } from "@pstephenwille/go-game-engine";
import type { Seat } from "./find-seat.ts";
import {
  type Color,
  type GameRecord,
  type Move,
  nextMoveNumber,
} from "./game.ts";
import type { GameStore, WinnerAndScores } from "./game-store.ts";
import { GameplayProblem } from "./gameplay-problem.ts";

const MOST_MOVES = 1000;

function otherColor(color: Color): Color {
  return color === "black" ? "white" : "black";
}

/** Worked out once, at Game End, and recorded with the Move that ended it (ADR 0014). */
function decideGameEnd(
  engine: Engine,
  gameAfterMove: GameRecord,
): WinnerAndScores | undefined {
  const gameEnd = engine.gameEnd(gameAfterMove);
  if (!gameEnd) return undefined;
  if (gameEnd.reason === "resignation") {
    return { winner: otherColor(gameEnd.resignedColor) };
  }
  const { winner, black, white } = engine.score(gameAfterMove);
  return { winner, scores: { black: black.total, white: white.total } };
}

/** Whose turn and which move number are Gameplay's to judge; the rules are the engine's. */
export async function makeMove(
  games: GameStore,
  engine: Engine,
  { game, color }: Seat,
  move: Move,
): Promise<Move> {
  if (move.moveNumber !== nextMoveNumber(game)) {
    throw new GameplayProblem("stale-move-number");
  }
  if (engine.gameEnd(game)) throw new GameplayProblem("game-ended");
  if (game.moves.length >= MOST_MOVES) throw new GameplayProblem("game-ended");
  if (color !== engine.colorToMove(game))
    throw new GameplayProblem("not-your-turn");
  const problem = engine.checkMove(game, move);
  if (problem) throw new GameplayProblem(problem);

  const gameAfterMove = { ...game, moves: [...game.moves, move] };
  const recorded = await games.recordIfNext(
    game.gameId,
    move,
    decideGameEnd(engine, gameAfterMove),
  );
  if (!recorded) throw new GameplayProblem("stale-move-number");
  return move;
}
