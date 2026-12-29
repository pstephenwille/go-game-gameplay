# go-game-gameplay

The Gameplay context: it creates Games, decides whether Placements are accepted, and shows each Stone to both Players live. A service on AWS, built with SST, Hono and DynamoDB.

## Setup

- Once per clone: `claude plugin install core@go-game-org-ai --scope project`
- `pnpm install`. GitHub Packages needs a classic token with `read:packages` in `~/.npmrc`.
- `pnpm sst install --stage dev` downloads the types `pnpm check` needs.
- Once per AWS account: `infra/aws-account/create-notification-key.sh` stores the key that signs Notifications. Deploys fail without it.
- Once per AWS account, after the first deploy: `infra/aws-account/subscribe-to-alarms.sh` asks for the address that alarms are emailed to. Never write that address in this repo, which is public.
- Docker must be running for the tests, which use DynamoDB Local.

## Commands

- Lint and typecheck: `pnpm check`
- Test: `pnpm test`
- Mutation check: before pushing a change to `src/`, stage any new files and run `pnpm test:mutations`. Run `npm ci` in `../go-game-org-ai/mutation-checks` once, and again when that repo changes its packages. Leave `DYNAMODB_LOCAL_ENDPOINT` unset, so that each run starts a fresh database. CI runs it too, and blocks the merge if the tests miss a deliberate break in a line you changed. Add a test, or an exception with its reason to `mutation-testing.json` if the break makes no difference (go-game-org-ai ADR 0004). `pnpm test:mutations:all` tries all of `src/`, which takes minutes, and lists everything the tests miss.
- Unfinished work: a skipped test, or a function marked `Unfinished: <url>`, may merge only with the full URL of an open issue in a block comment directly above it. To check, run `node ../go-game-org-ai/mutation-checks/src/check-unfinished-work-cli.ts`.
- Merging: GitHub refuses to merge or push to `master` until `check` and `changed-mutants` have passed on that commit. Upgrades record them as statuses, because GitHub doesn't count the checks they start (go-game-org-ai ADR 0002).
- Mutation score: `mutation-score.yml` measures all of `src/` after each Deploy run and puts the score on the `mutation-score` branch (go-game-org-ai ADR 0005). Its log lists what the tests miss. Nothing waits for it. Never edit or delete that branch.
- Deploy: merging to `master` deploys the shared `dev` stage, then runs `pnpm test:deployed` against it. It ends with go-game-fe's two-player test, which plays on the deployed site.
- Failed Game starts: a start that fails stays in `GameStartQueue` and is tried again about every 5 minutes. From 20 hours after its Challenge was accepted it is a Failed Start, kept in `FailedGameStarts` for up to 14 days (domain ADR 0021). The final notice is emailed when that queue stops being empty, so delete its messages once their cause is found, or the next final notice isn't sent.
- Measure: the Measure workflow, started by hand, times Moves on `dev`.

## Domain

Terms, decisions and contracts come from `@pstephenwille/go-game-domain`. For a term, use the `domain` MCP server; read decisions in `node_modules/@pstephenwille/go-game-domain/docs/adr/`.

## Boundaries

- Requests, responses and events follow the contracts in `node_modules/@pstephenwille/go-game-domain/contracts/gameplay/`. A contract change goes through a pull request to `go-game-domain`. Publishing it starts the upgrade here: `upgrade-shared-packages.yml` merges and deploys it if the checks pass, and opens an issue if they don't.
- Never call Players. It announces each Game start on its event bus, and tokens carry the Player id (ADR 0005).
- The rules of Go live in `@pstephenwille/go-game-engine`, not here. This service decides only whose turn it is and which move number comes next.
- The Game Record is the source of truth (ADR 0003). Derive Board state from it; never store it. The one exception is the Winner and Scores: the engine works them out once, at Game End, and they are stored with the Move that ended the Game (ADR 0014).
