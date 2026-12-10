import { CognitoJwtVerifier } from "aws-jwt-verify";
import { createConnectionAuthorizer } from "../authorize-connection.ts";
import { requiredEnvironment } from "./required-environment.ts";

export const handler = createConnectionAuthorizer(
  CognitoJwtVerifier.create({
    userPoolId: requiredEnvironment("USER_POOL_ID"),
    clientId: requiredEnvironment("CLIENT_IDS").split(","),
    tokenUse: "id",
  }),
);
