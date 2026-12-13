export type Color = "black" | "white";

export interface Point {
  column: number;
  row: number;
}

export interface Placement {
  type: "placement";
  moveNumber: number;
  color: Color;
  point: Point;
}

export interface Pass {
  type: "pass";
  moveNumber: number;
  color: Color;
}

export interface Resignation {
  type: "resignation";
  moveNumber: number;
  color: Color;
}

export interface DeadStoneProposal {
  type: "dead-stone-proposal";
  moveNumber: number;
  color: Color;
  candidates: Point[];
}

export interface Acceptance {
  type: "acceptance";
  moveNumber: number;
  color: Color;
}

export interface Dispute {
  type: "dispute";
  moveNumber: number;
  color: Color;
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
  moves: Move[];
}

export interface GameStarted {
  type: "GameStarted";
  gameId: string;
  blackPlayerId: string;
  whitePlayerId: string;
  boardSize: number;
}

export function colorOf(game: GameRecord, playerId: string): Color | undefined {
  if (playerId === game.blackPlayerId) return "black";
  if (playerId === game.whitePlayerId) return "white";
  return undefined;
}

export function nextMoveNumber(game: GameRecord): number {
  return game.moves.length + 1;
}

export function colorToMove(game: GameRecord): Color {
  return game.moves.length % 2 === 0 ? "black" : "white";
}
