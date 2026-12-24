import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  paginateQuery,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { GameRecord, Move, PlayerNames } from "./game.ts";

export type WinnerAndScores = Pick<GameRecord, "winner" | "scores">;

const PLAYER_INDEXES = [
  { IndexName: "BlackPlayer", playerField: "blackPlayerId" },
  { IndexName: "WhitePlayer", playerField: "whitePlayerId" },
];

export interface PlayedGame {
  game: GameRecord;
  lastPlayedAt: string;
}

export interface StoredGame extends GameRecord, PlayerNames {
  lastPlayedAt: string;
}

/** Keeps the date and Player Names out of the Game Record, whose contract has no place for them. */
function readStored({
  lastPlayedAt,
  blackPlayerName: _blackPlayerName,
  whitePlayerName: _whitePlayerName,
  ...game
}: StoredGame): PlayedGame {
  return { game, lastPlayedAt };
}

export class GameStore {
  readonly #database: DynamoDBDocumentClient;
  readonly #tableName: string;
  readonly #now: () => Date;

  constructor(
    database: DynamoDBDocumentClient,
    tableName: string,
    now: () => Date = () => new Date(),
  ) {
    this.#database = database;
    this.#tableName = tableName;
    this.#now = now;
  }

  async addIfNew(
    game: GameRecord,
    playerNames: PlayerNames = {},
  ): Promise<void> {
    const stored: StoredGame = {
      ...game,
      ...playerNames,
      lastPlayedAt: this.#timestamp(),
    };
    try {
      await this.#database.send(
        new PutCommand({
          TableName: this.#tableName,
          Item: stored,
          ConditionExpression: "attribute_not_exists(gameId)",
        }),
      );
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
    }
  }

  async find(gameId: string): Promise<GameRecord | undefined> {
    const { Item } = await this.#database.send(
      new GetCommand({
        TableName: this.#tableName,
        Key: { gameId },
        ConsistentRead: true,
      }),
    );
    return Item && readStored(Item as StoredGame).game;
  }

  async listFor(playerId: string): Promise<PlayedGame[]> {
    const gamesByColor = await Promise.all(
      PLAYER_INDEXES.map((index) => this.#listIn(index, playerId)),
    );
    return gamesByColor.flat();
  }

  async #listIn(
    { IndexName, playerField }: (typeof PLAYER_INDEXES)[number],
    playerId: string,
  ): Promise<PlayedGame[]> {
    const games: PlayedGame[] = [];
    const pages = paginateQuery(
      { client: this.#database },
      {
        TableName: this.#tableName,
        IndexName,
        KeyConditionExpression: `${playerField} = :playerId`,
        ExpressionAttributeValues: { ":playerId": playerId },
      },
    );
    for await (const { Items = [] } of pages) {
      games.push(...(Items as StoredGame[]).map(readStored));
    }
    return games;
  }

  #timestamp(): string {
    return this.#now().toISOString();
  }

  /** A Move that ends the Game is recorded together with its Winner and Scores, so no reader sees one without the other. */
  async recordIfNext(
    gameId: string,
    move: Move,
    gameEnd: WinnerAndScores = {},
  ): Promise<boolean> {
    const endFields = Object.entries(gameEnd);
    const setEndFields = endFields.map(([field]) => `, ${field} = :${field}`);
    try {
      await this.#database.send(
        new UpdateCommand({
          TableName: this.#tableName,
          Key: { gameId },
          UpdateExpression: `SET moves = list_append(moves, :newMoves), lastPlayedAt = :playedAt${setEndFields.join("")}`,
          ConditionExpression: "size(moves) = :earlierMoves",
          ExpressionAttributeValues: {
            ":newMoves": [move],
            ":playedAt": this.#timestamp(),
            ":earlierMoves": move.moveNumber - 1,
            ...Object.fromEntries(
              endFields.map(([field, value]) => [`:${field}`, value]),
            ),
          },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }
}
