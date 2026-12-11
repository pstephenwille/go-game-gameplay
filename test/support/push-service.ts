import {
  createDecipheriv,
  createECDH,
  type ECDH,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { createServer, type IncomingHttpHeaders } from "node:http";
import { buffer } from "node:stream/consumers";
import type { NotificationSubscription } from "../../src/notification-subscription-store.ts";

const GCM_TAG_BYTES = 16;
const SALT_BYTES = 16;
const KEY_LENGTH_POSITION = 20;

interface Browser {
  keys: ECDH;
  auth: Buffer;
  received: unknown[];
}

export interface FakePushService {
  newBrowser(): NotificationSubscription;
  received(browser: NotificationSubscription): unknown[];
  lastHeaders(): IncomingHttpHeaders;
  answer(browser: NotificationSubscription, status: number): void;
  stop(): void;
}

function derive(secret: Buffer, salt: Buffer, info: Buffer, bytes: number) {
  return Buffer.from(hkdfSync("sha256", secret, salt, info, bytes));
}

/** Decrypts as RFC 8291 has a browser do, so a test sees what a browser would. */
function decrypt({ keys, auth }: Browser, message: Buffer): unknown {
  const salt = message.subarray(0, SALT_BYTES);
  const keyStart = KEY_LENGTH_POSITION + 1;
  const keyEnd = keyStart + message[KEY_LENGTH_POSITION];
  const senderKey = message.subarray(keyStart, keyEnd);
  const secret = derive(
    keys.computeSecret(senderKey),
    auth,
    Buffer.concat([
      Buffer.from("WebPush: info\0"),
      keys.getPublicKey(),
      senderKey,
    ]),
    32,
  );
  const decipher = createDecipheriv(
    "aes-128-gcm",
    derive(secret, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
    derive(secret, salt, Buffer.from("Content-Encoding: nonce\0"), 12),
  );
  decipher.setAuthTag(message.subarray(-GCM_TAG_BYTES));
  const padded = Buffer.concat([
    decipher.update(message.subarray(keyEnd, -GCM_TAG_BYTES)),
    decipher.final(),
  ]);
  return JSON.parse(padded.subarray(0, padded.lastIndexOf(2)).toString());
}

export async function startFakePushService(): Promise<FakePushService> {
  const browsers = new Map<string, Browser>();
  const answers = new Map<string, number>();
  let headers: IncomingHttpHeaders = {};

  const server = createServer(async (request, response) => {
    const path = request.url ?? "";
    const message = await buffer(request);
    headers = request.headers;
    const status = answers.get(path) ?? 201;
    const browser = browsers.get(path);
    if (browser && status === 201) {
      browser.received.push(decrypt(browser, message));
    }
    response.writeHead(status).end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("The fake push service has no port");
  }
  const origin = `http://localhost:${address.port}`;
  const pathOf = ({ endpoint }: NotificationSubscription) =>
    new URL(endpoint).pathname;

  return {
    newBrowser() {
      const path = `/${randomUUID()}`;
      const keys = createECDH("prime256v1");
      const p256dh = keys.generateKeys("base64url");
      const auth = randomBytes(16);
      browsers.set(path, { keys, auth, received: [] });
      return {
        endpoint: origin + path,
        keys: { p256dh, auth: auth.toString("base64url") },
      };
    },
    received: (browser) => browsers.get(pathOf(browser))?.received ?? [],
    lastHeaders: () => headers,
    answer: (browser, status) => answers.set(pathOf(browser), status),
    stop: () => server.close(),
  };
}
