import { GetParametersByPathCommand, SSMClient } from "@aws-sdk/client-ssm";

const ssm = new SSMClient();

export interface Deployment {
  apiUrl: string;
  websocketUrl: string;
  playersApiUrl: string;
  userPoolId: string;
  testClientId: string;
}

async function publishedBy(
  service: "players" | "gameplay",
): Promise<(name: string) => string> {
  const path = `/go-game/dev/${service}/`;
  const { Parameters = [] } = await ssm.send(
    new GetParametersByPathCommand({ Path: path }),
  );
  return (name) => {
    const parameter = Parameters.find(({ Name }) => Name === path + name);
    if (!parameter?.Value) throw new Error(`${path}${name} is not published`);
    return parameter.Value;
  };
}

export async function findDeployment(): Promise<Deployment> {
  const gameplay = await publishedBy("gameplay");
  const players = await publishedBy("players");
  return {
    apiUrl: gameplay("api-url").replace(/\/$/, ""),
    websocketUrl: gameplay("websocket-url"),
    playersApiUrl: players("api-url").replace(/\/$/, ""),
    userPoolId: players("user-pool-id"),
    testClientId: players("test-client-id"),
  };
}
