import { generateKeyPairSync, type KeyObject, sign } from "node:crypto";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import type { APIGatewayRequestAuthorizerEvent } from "aws-lambda";
import { expect, test, vi } from "vitest";
import { createConnectionAuthorizer } from "../src/authorize-connection.ts";

const USER_POOL_ID = "us-east-1_Example";
const CLIENT_ID = "web-client";
const KEY_ID = "key-1";
const METHOD_ARN = "arn:aws:execute-api:us-east-1:1:api/dev/$connect";
/** https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_version.html */
const CURRENT_AWS_POLICY_VERSION = "2012-10-17";
const HOUR_IN_SECONDS = 60 * 60;
const now = Math.floor(Date.now() / 1000);

const userPoolKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const otherKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });

const validClaims = {
  iss: `https://cognito-idp.us-east-1.amazonaws.com/${USER_POOL_ID}`,
  aud: CLIENT_ID,
  sub: "account-1",
  token_use: "id",
  iat: now,
  exp: now + HOUR_IN_SECONDS,
  playerId: "a3e5b8d2-41c7-4f0a-8b6e-7d9c2e1f4b02",
};

function encode(part: object): string {
  return Buffer.from(JSON.stringify(part)).toString("base64url");
}

function signToken(
  claims: object,
  key: KeyObject = userPoolKeys.privateKey,
): string {
  const content = `${encode({ alg: "RS256", kid: KEY_ID })}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(content), key);
  return `${content}.${signature.toString("base64url")}`;
}

const verifier = CognitoJwtVerifier.create({
  userPoolId: USER_POOL_ID,
  clientId: [CLIENT_ID],
  tokenUse: "id",
});
verifier.cacheJwks({
  keys: [
    {
      ...userPoolKeys.publicKey.export({ format: "jwk" }),
      kid: KEY_ID,
      alg: "RS256",
      use: "sig",
    } as never,
  ],
});
const authorize = createConnectionAuthorizer(verifier);

function connectWith(token?: string) {
  return authorize({
    methodArn: METHOD_ARN,
    queryStringParameters: { token },
  } as unknown as APIGatewayRequestAuthorizerEvent);
}

test("a current identity token is allowed, and names its Player", async () => {
  const decision = await connectWith(signToken(validClaims));

  expect(decision.policyDocument).toEqual({
    Version: CURRENT_AWS_POLICY_VERSION,
    Statement: [
      {
        Action: "execute-api:Invoke",
        Effect: "Allow",
        Resource: METHOD_ARN,
      },
    ],
  });
  expect(decision.context).toEqual({ playerId: validClaims.playerId });
});

test.each([
  ["no token", undefined],
  ["a token that is not a JWT", "not-a-token"],
  [
    "a token the user pool did not sign",
    signToken(validClaims, otherKeys.privateKey),
  ],
  ["an expired token", signToken({ ...validClaims, exp: now - 1 })],
  ["an access token", signToken({ ...validClaims, token_use: "access" })],
  [
    "a token for another application",
    signToken({ ...validClaims, aud: "other-client" }),
  ],
  [
    "a token without a Player id",
    signToken({ ...validClaims, playerId: undefined }),
  ],
])("%s is refused", async (_credential, token) => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});

  await expect(connectWith(token)).rejects.toThrow(/^Unauthorized$/);

  expect(JSON.stringify(log.mock.calls)).not.toContain(String(token ?? "eyJ"));
  log.mockRestore();
});
