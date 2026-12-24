import type { EventBridgeEvent } from "aws-lambda";
import type { NotifyPlayer } from "./notify-player.ts";

interface RematchPlayers {
  endedGameId: string;
  creatorPlayerId: string;
  opponentPlayerId: string;
}

export interface RematchOffered extends RematchPlayers {
  type: "RematchOffered";
  creatorPlayerName?: string;
}

export interface RematchAccepted extends RematchPlayers {
  type: "RematchAccepted";
  gameId: string;
  opponentPlayerName?: string;
}

export interface RematchDeclined extends RematchPlayers {
  type: "RematchDeclined";
  opponentPlayerName?: string;
}

export type RematchEvent = RematchOffered | RematchAccepted | RematchDeclined;

export function createRematchNotifier(notifyPlayer: NotifyPlayer) {
  return async ({
    detail: event,
  }: EventBridgeEvent<string, RematchEvent>): Promise<void> => {
    const aboutEndedGame = {
      type: "Notification",
      gameId: event.endedGameId,
    } as const;
    switch (event.type) {
      case "RematchOffered":
        return notifyPlayer(event.opponentPlayerId, {
          ...aboutEndedGame,
          reason: "rematch-offered",
          opponentPlayerName: event.creatorPlayerName,
        });
      case "RematchAccepted":
        return notifyPlayer(event.creatorPlayerId, {
          ...aboutEndedGame,
          reason: "rematch-accepted",
          opponentPlayerName: event.opponentPlayerName,
          newGameId: event.gameId,
        });
      case "RematchDeclined":
        return notifyPlayer(event.creatorPlayerId, {
          ...aboutEndedGame,
          reason: "rematch-declined",
          opponentPlayerName: event.opponentPlayerName,
        });
    }
  };
}
