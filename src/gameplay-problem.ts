const PROBLEMS = {
  unauthenticated: { status: 401, title: "Sign in as a Player" },
  "not-your-game": {
    status: 403,
    title: "You are not one of this Game's Players",
  },
  "game-not-found": { status: 404, title: "No such Game" },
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
