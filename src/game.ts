export type Color = "black" | "white";

export interface Point {
  column: number;
  row: number;
}

export interface Placement {
  type: "placement";
  moveNumber: number;
  color: Color;
  madeAt: string;
  point: Point;
}

export interface Pass {
  type: "pass";
  moveNumber: number;
  color: Color;
  madeAt: string;
}

export interface Resignation {
  type: "resignation";
  moveNumber: number;
  color: Color;
  madeAt: string;
}

export interface DeadStoneProposal {
  type: "dead-stone-proposal";
  moveNumber: number;
  color: Color;
  madeAt: string;
  candidates: Point[];
}

export interface Acceptance {
  type: "acceptance";
  moveNumber: number;
  color: Color;
  madeAt: string;
  /** Only on White's Acceptance of a Dead Stone Proposal: Points of Black Stones. */
  candidates?: Point[];
}

export interface Dispute {
  type: "dispute";
  moveNumber: number;
  color: Color;
  madeAt: string;
}

export type Move =
  | Placement
  | Pass
  | Resignation
  | DeadStoneProposal
  | Acceptance
  | Dispute;

export interface GameRecord {
  gameId: string;
  blackPlayerId: string;
  whitePlayerId: string;
  boardSize: number;
  startedAt: string;
  moves: Move[];
  winner?: Color;
  scores?: Scores;
}

export interface Scores {
  black: number;
  white: number;
}

/** As they were when the Game started, and only of Players who had one. */
export interface PlayerNames {
  blackPlayerName?: string;
  whitePlayerName?: string;
}

export interface GameStarted extends PlayerNames {
  type: "GameStarted";
  gameId: string;
  blackPlayerId: string;
  whitePlayerId: string;
  boardSize: number;
  startedAt: string;
}

export function colorOf(game: GameRecord, playerId: string): Color | undefined {
  if (playerId === game.blackPlayerId) return "black";
  if (playerId === game.whitePlayerId) return "white";
  return undefined;
}

export function nextMoveNumber(game: GameRecord): number {
  return game.moves.length + 1;
}
