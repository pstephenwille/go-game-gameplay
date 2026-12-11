const PROBLEMS = {
  unauthenticated: { status: 401, title: "Sign in as a Player" },
  "malformed-request": {
    status: 400,
    title: "The request is not one Gameplay understands",
  },
  "not-your-game": {
    status: 403,
    title: "You are not one of this Game's Players",
  },
  "game-not-found": { status: 404, title: "No such Game" },
  "not-your-turn": { status: 409, title: "It is the other Player's turn" },
  "stale-move-number": {
    status: 409,
    title: "That is not the next move number",
  },
  "game-ended": { status: 409, title: "The Game has ended" },
  "point-off-board": { status: 422, title: "That Point is off the Board" },
  "point-occupied": { status: 422, title: "That Point already has a Stone" },
  "self-capture": {
    status: 422,
    title: "That Placement would leave your Stones with no Liberties",
  },
  "situational-superko": {
    status: 422,
    title: "That Placement would repeat an earlier Board",
  },
} as const;

export type ProblemCode = keyof typeof PROBLEMS;

export class GameplayProblem extends Error {
  readonly code: ProblemCode;

  constructor(code: ProblemCode) {
    super(PROBLEMS[code].title);
    this.code = code;
  }

  get status() {
    return PROBLEMS[this.code].status;
  }
}
