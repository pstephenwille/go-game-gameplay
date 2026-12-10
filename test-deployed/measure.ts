import { TemporaryAccounts } from "./accounts.ts";
import { type DeployedGame, placeStone, startGame } from "./deployed-game.ts";
import { type Deployment, findDeployment } from "./deployment.ts";
import { connect } from "./live-connection.ts";

const GAME_COUNT = 20;
const BOARD_SIZE = 9;
const MOVES_PER_GAME = BOARD_SIZE * BOARD_SIZE;

interface MoveTiming {
  responseMilliseconds: number;
  pushMilliseconds: number;
}

function percentile(values: number[], fraction: number): number {
  const ascending = values.toSorted((left, right) => left - right);
  const position = Math.ceil(ascending.length * fraction) - 1;
  return Math.round(ascending[position]);
}

function describe(label: string, values: number[]): string {
  const median = percentile(values, 0.5);
  const slow = percentile(values, 0.95);
  return `${label}: median ${median} ms, 95th percentile ${slow} ms`;
}

async function fillBoard(
  deployment: Deployment,
  { gameId, blackToken, whiteToken }: DeployedGame,
): Promise<MoveTiming[]> {
  const live = await connect(deployment, { gameId, token: whiteToken });
  const timings: MoveTiming[] = [];
  for (let moveNumber = 1; moveNumber <= MOVES_PER_GAME; moveNumber += 1) {
    const token = moveNumber % 2 === 1 ? blackToken : whiteToken;
    const point = {
      column: ((moveNumber - 1) % BOARD_SIZE) + 1,
      row: Math.ceil(moveNumber / BOARD_SIZE),
    };
    const sentAt = performance.now();
    const response = await placeStone(
      deployment,
      gameId,
      token,
      moveNumber,
      point,
    );
    const respondedAt = performance.now();
    if (response.status !== 201) {
      throw new Error(`Move ${moveNumber} was answered ${response.status}`);
    }
    const { receivedAt } = await live.stone(moveNumber);
    timings.push({
      responseMilliseconds: respondedAt - sentAt,
      pushMilliseconds: receivedAt - sentAt,
    });
  }
  live.close();
  return timings;
}

const deployment = await findDeployment();
const accounts = new TemporaryAccounts(
  deployment.userPoolId,
  deployment.testClientId,
);
try {
  const creator = await accounts.create();
  const friend = await accounts.create();
  const games = await Promise.all(
    Array.from({ length: GAME_COUNT }, () =>
      startGame(deployment, creator.identityToken, friend.identityToken),
    ),
  );

  const startedAt = performance.now();
  const timings = (
    await Promise.all(games.map((game) => fillBoard(deployment, game)))
  ).flat();
  const seconds = (performance.now() - startedAt) / 1000;

  console.log(`${GAME_COUNT} Games at once, ${timings.length} Moves`);
  console.log(`${(timings.length / seconds).toFixed(1)} Moves per second`);
  console.log(
    describe(
      "Response",
      timings.map((timing) => timing.responseMilliseconds),
    ),
  );
  console.log(
    describe(
      "Stone reaches the opponent",
      timings.map((timing) => timing.pushMilliseconds),
    ),
  );
} finally {
  await accounts.deleteAll();
}
