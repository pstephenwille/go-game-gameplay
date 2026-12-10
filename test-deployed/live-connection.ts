import type { StonePlaced } from "./deployed-game.ts";
import type { Deployment } from "./deployment.ts";

export interface ReceivedStone {
  event: StonePlaced;
  receivedAt: number;
}

export interface LiveConnection {
  stone(moveNumber: number): Promise<ReceivedStone>;
  close(): void;
}

export function connect(
  { websocketUrl }: Deployment,
  credentials: Record<string, string>,
): Promise<LiveConnection> {
  const socket = new WebSocket(
    `${websocketUrl}?${new URLSearchParams(credentials)}`,
  );
  const received = new Map<number, ReceivedStone>();
  const waiting = new Map<number, (stone: ReceivedStone) => void>();

  socket.addEventListener("message", ({ data }) => {
    const event: StonePlaced = JSON.parse(data);
    const stone = { event, receivedAt: performance.now() };
    received.set(event.placement.moveNumber, stone);
    waiting.get(event.placement.moveNumber)?.(stone);
  });

  const connection: LiveConnection = {
    stone: (moveNumber) =>
      new Promise((resolve) => {
        const stone = received.get(moveNumber);
        if (stone) resolve(stone);
        else waiting.set(moveNumber, resolve);
      }),
    close: () => socket.close(),
  };

  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => resolve(connection));
    socket.addEventListener("error", () =>
      reject(new Error("The connection was refused")),
    );
  });
}
