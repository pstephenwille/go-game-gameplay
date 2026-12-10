import type {
  APIGatewayAuthorizerResult,
  APIGatewayRequestAuthorizerEvent,
} from "aws-lambda";

/** API Gateway refuses the connection with status 401 only for this exact message. */
const UNAUTHORIZED = "Unauthorized";

export interface TokenVerifier {
  verify(token: string): Promise<{ sub: string; playerId?: unknown }>;
}

export function createConnectionAuthorizer(tokens: TokenVerifier) {
  return async ({
    methodArn,
    queryStringParameters,
  }: APIGatewayRequestAuthorizerEvent): Promise<APIGatewayAuthorizerResult> => {
    const playerId = await findPlayerId(tokens, queryStringParameters?.token);
    return {
      principalId: playerId,
      policyDocument: {
        Version: "2012-10-17",
        Statement: [
          {
            Action: "execute-api:Invoke",
            Effect: "Allow",
            Resource: methodArn,
          },
        ],
      },
      context: { playerId },
    };
  };
}

async function findPlayerId(
  tokens: TokenVerifier,
  token = "",
): Promise<string> {
  try {
    const { playerId } = await tokens.verify(token);
    if (!playerId) throw new Error("The token has no Player id");
    return String(playerId);
  } catch (error) {
    console.warn("Refused a connection:", (error as Error).name);
    throw new Error(UNAUTHORIZED);
  }
}
