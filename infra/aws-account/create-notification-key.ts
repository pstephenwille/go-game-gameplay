import {
  DescribeParametersCommand,
  PutParameterCommand,
  SSMClient,
} from "@aws-sdk/client-ssm";
import { generateVAPIDKeys } from "web-push";

const PUBLIC_KEY_NAME = "/go-game/dev/gameplay/notification-public-key";
const PRIVATE_KEY_NAME = "/go-game/dev/gameplay/notification-private-key";

const ssm = new SSMClient({ region: "us-east-1" });

const { Parameters: existing = [] } = await ssm.send(
  new DescribeParametersCommand({
    ParameterFilters: [{ Key: "Name", Values: [PRIVATE_KEY_NAME] }],
  }),
);
if (existing.length > 0) {
  console.error(
    "A signing key already exists. Replacing it would silence every browser that has Notifications on.",
  );
  process.exit(1);
}

const { publicKey, privateKey } = generateVAPIDKeys();
await ssm.send(
  new PutParameterCommand({
    Name: PUBLIC_KEY_NAME,
    Type: "String",
    Value: publicKey,
    Overwrite: true,
  }),
);
await ssm.send(
  new PutParameterCommand({
    Name: PRIVATE_KEY_NAME,
    Type: "SecureString",
    Value: privateKey,
  }),
);
console.log("The signing key is stored.");
