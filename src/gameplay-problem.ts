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
  "dead-stone-proposal-due": {
    status: 422,
    title: "Both Players have passed, so propose the Dead Stones",
  },
  "answer-due": {
    status: 422,
    title: "Accept or dispute the other Player's candidates",
  },
  "no-dead-stone-proposal-due": {
    status: 422,
    title: "A Dead Stone Proposal is due only after both Players pass",
  },
  "no-candidates-to-answer": {
    status: 422,
    title: "There are no candidates for you to answer",
  },
  "candidates-not-allowed": {
    status: 422,
    title:
      "Only White's Acceptance of a Dead Stone Proposal may identify Stones",
  },
  "point-empty": { status: 422, title: "That Point has no Stone" },
  "own-stone": {
    status: 422,
    title: "Identify only the other Player's Stones as dead",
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
