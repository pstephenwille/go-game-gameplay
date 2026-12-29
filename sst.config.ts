/// <reference path="./.sst/platform/config.d.ts" />

const AWS_REGION = "us-east-1";
const SHARED_STAGE = "dev";
/**
 * Leaves out OPTIONS, because a browser's preflight check carries no token and
 * API Gateway answers it only when no route matches.
 */
const AUTHENTICATED_METHODS = ["GET", "POST", "PUT", "DELETE"];
const FUNCTION_DEFAULTS = {
  architecture: "arm64",
  runtime: "nodejs24.x",
} as const;
const LONGEST_PUSH_RETRY_SECONDS = 60;
const LONGEST_NOTIFICATION_RETRY_SECONDS = 60 * 60;
const MOST_NOTIFICATION_RETRIES = 2;
/** Push services are told who sends to them. */
const SITE_URL = "https://go.swille.site";
/** Created by infra/aws-account/create-deploy-role.sh; the deploy role may create only roles bound by it. */
const PERMISSIONS_BOUNDARY = "go-game-gameplay-boundary";
const FAILED_EVENT_RETENTION_SECONDS = 14 * 24 * 60 * 60;
/** With one try every 5 minutes, the last is 20 hours after the first (domain ADR 0021). */
const MOST_GAME_START_TRIES = 240;
const MINUTES_BEFORE_A_WAITING_START_IS_REPORTED = 15;

export default $config({
  app(input) {
    if (input.stage !== SHARED_STAGE) {
      throw new Error(`The only stage is ${SHARED_STAGE}, not ${input.stage}`);
    }
    return {
      name: "go-game-gameplay",
      home: "aws",
      removal: "retain",
      providers: { aws: { region: AWS_REGION } },
    };
  },

  async run() {
    const { accountId } = await aws.getCallerIdentity();
    $transform(aws.iam.Role, (role) => {
      role.permissionsBoundary = `arn:aws:iam::${accountId}:policy/${PERMISSIONS_BOUNDARY}`;
    });
    function playersParameter(name: string) {
      return aws.ssm.getParameterOutput({
        name: `/go-game/${$app.stage}/players/${name}`,
      }).insecureValue;
    }
    function notificationKey(half: "public" | "private") {
      return aws.ssm.getParameterOutput({
        name: `/go-game/${$app.stage}/gameplay/notification-${half}-key`,
      }).value;
    }
    const userPoolId = playersParameter("user-pool-id");
    const webClientId = playersParameter("web-client-id");
    const testClientId = playersParameter("test-client-id");

    const gamesTable = new sst.aws.Dynamo("Games", {
      fields: {
        gameId: "string",
        blackPlayerId: "string",
        whitePlayerId: "string",
      },
      primaryIndex: { hashKey: "gameId" },
      globalIndexes: {
        BlackPlayer: { hashKey: "blackPlayerId" },
        WhitePlayer: { hashKey: "whitePlayerId" },
      },
      stream: "new-and-old-images",
    });
    const connectionsTable = new sst.aws.Dynamo("Connections", {
      fields: { gameId: "string", connectionId: "string" },
      primaryIndex: { hashKey: "gameId", rangeKey: "connectionId" },
      ttl: "expiresAt",
    });

    const notificationSubscriptionsTable = new sst.aws.Dynamo(
      "NotificationSubscriptions",
      {
        fields: { endpoint: "string", playerId: "string" },
        primaryIndex: { hashKey: "endpoint" },
        globalIndexes: { Player: { hashKey: "playerId" } },
      },
    );

    const failedGameStarts = new sst.aws.Queue("FailedGameStarts", {
      transform: {
        queue: { messageRetentionSeconds: FAILED_EVENT_RETENTION_SECONDS },
      },
    });
    const gameStartQueue = new sst.aws.Queue("GameStartQueue", {
      visibilityTimeout: "5 minutes",
      dlq: { queue: failedGameStarts.arn, retry: MOST_GAME_START_TRIES },
    });
    const createGame = new sst.aws.Function("CreateGame", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/create-game.handler",
      environment: {
        GAMES_TABLE: gamesTable.name,
        FAILED_GAME_STARTS_URL: failedGameStarts.url,
      },
      permissions: [
        {
          actions: ["dynamodb:GetItem", "dynamodb:PutItem"],
          resources: [gamesTable.arn],
        },
        { actions: ["sqs:SendMessage"], resources: [failedGameStarts.arn] },
        {
          actions: [
            "sqs:ChangeMessageVisibility",
            "sqs:DeleteMessage",
            "sqs:GetQueueAttributes",
            "sqs:ReceiveMessage",
          ],
          resources: [gameStartQueue.arn],
        },
      ],
    });
    new aws.lambda.EventSourceMapping("QueuedGameStarts", {
      eventSourceArn: gameStartQueue.arn,
      functionName: createGame.name,
      batchSize: 1,
    });
    const playersEventBus = playersParameter("event-bus-arn").apply(
      (arn) => arn.split("/")[1],
    );
    const gameStarts = new aws.cloudwatch.EventRule("GameStarts", {
      name: `${$app.name}-${$app.stage}-GameStarts`,
      eventBusName: playersEventBus,
      eventPattern: JSON.stringify({
        source: ["go-game.players"],
        "detail-type": ["GameStarted"],
      }),
    });
    const queueAcceptsGameStarts = new aws.sqs.QueuePolicy(
      "QueueAcceptsGameStarts",
      {
        queueUrl: gameStartQueue.url,
        policy: $jsonStringify({
          Version: "2012-10-17",
          Statement: [
            {
              Effect: "Allow",
              Principal: { Service: "events.amazonaws.com" },
              Action: "sqs:SendMessage",
              Resource: gameStartQueue.arn,
              Condition: { ArnEquals: { "aws:SourceArn": gameStarts.arn } },
            },
          ],
        }),
      },
    );
    new aws.cloudwatch.EventTarget(
      "GameStartsTarget",
      {
        eventBusName: playersEventBus,
        rule: gameStarts.name,
        arn: gameStartQueue.arn,
      },
      { dependsOn: [queueAcceptsGameStarts] },
    );

    /** infra/aws-account/subscribe-to-alarms.sh adds the owner's address, which must stay out of this public repo. */
    const alarms = new aws.sns.Topic("Alarms", {
      name: `${$app.name}-${$app.stage}-Alarms`,
    });
    const messagesIn = (
      queue: sst.aws.Queue,
      metricName: string,
      id: string,
    ) => ({
      id,
      metric: {
        namespace: "AWS/SQS",
        metricName,
        dimensions: { QueueName: queue.nodes.queue.name },
        period: 60,
        stat: "Maximum",
      },
    });
    /** SQS leaves a message out of the oldest message's age after three tries, so this counts messages instead. */
    new aws.cloudwatch.MetricAlarm("GameStartsWaiting", {
      name: `${$app.name}-${$app.stage}-GameStartsWaiting`,
      alarmDescription: `A Game has failed to start for ${MINUTES_BEFORE_A_WAITING_START_IS_REPORTED} minutes. It is tried again every 5 minutes, until 20 hours after its Challenge was accepted.`,
      metricQueries: [
        messagesIn(
          gameStartQueue,
          "ApproximateNumberOfMessagesVisible",
          "waiting",
        ),
        messagesIn(
          gameStartQueue,
          "ApproximateNumberOfMessagesNotVisible",
          "beingTried",
        ),
        {
          id: "unfinished",
          expression: "waiting + beingTried",
          label: "Games that haven't started",
          returnData: true,
        },
      ],
      comparisonOperator: "GreaterThanThreshold",
      threshold: 0,
      evaluationPeriods: MINUTES_BEFORE_A_WAITING_START_IS_REPORTED,
      treatMissingData: "notBreaching",
      alarmActions: [alarms.arn],
    });
    new aws.cloudwatch.MetricAlarm("GameStartsFailed", {
      name: `${$app.name}-${$app.stage}-GameStartsFailed`,
      alarmDescription:
        "Final notice: a Game couldn't be started within 20 hours, so it was called off. Nothing has to be resent. The FailedGameStarts queue keeps its start for up to 14 days, to find the cause.",
      namespace: "AWS/SQS",
      metricName: "ApproximateNumberOfMessagesVisible",
      dimensions: { QueueName: failedGameStarts.nodes.queue.name },
      statistic: "Maximum",
      period: 60,
      evaluationPeriods: 1,
      comparisonOperator: "GreaterThanThreshold",
      threshold: 0,
      treatMissingData: "notBreaching",
      alarmActions: [alarms.arn],
    });

    const api = new sst.aws.ApiGatewayV2("Api", {
      cors: { allowHeaders: ["authorization", "content-type"] },
    });
    const signedIn = api.addAuthorizer({
      name: "SignedIn",
      jwt: {
        issuer: $interpolate`https://cognito-idp.${AWS_REGION}.amazonaws.com/${userPoolId}`,
        audiences: [webClientId, testClientId],
      },
    });
    const serveApi = new sst.aws.Function("ServeApi", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/api.handler",
      nodejs: { install: ["@pstephenwille/go-game-engine"] },
      environment: {
        GAMES_TABLE: gamesTable.name,
        NOTIFICATION_SUBSCRIPTIONS_TABLE: notificationSubscriptionsTable.name,
      },
      permissions: [
        {
          actions: ["dynamodb:GetItem", "dynamodb:UpdateItem"],
          resources: [gamesTable.arn],
        },
        {
          actions: ["dynamodb:Query"],
          resources: [$interpolate`${gamesTable.arn}/index/*`],
        },
        {
          actions: ["dynamodb:PutItem", "dynamodb:DeleteItem"],
          resources: [notificationSubscriptionsTable.arn],
        },
      ],
    });
    for (const method of AUTHENTICATED_METHODS) {
      api.route(`${method} /{proxy+}`, serveApi.arn, {
        auth: { jwt: { authorizer: signedIn.id } },
      });
    }

    const { LIVE_UPDATES_ACCESS_LOG_FORMAT } = await import(
      "./infra/live-updates-access-log.ts"
    );
    const liveUpdates = new sst.aws.ApiGatewayWebSocket("LiveUpdates", {
      transform: {
        stage: (stage) => {
          stage.accessLogSettings = $output(stage.accessLogSettings).apply(
            (settings) => {
              if (!settings) {
                throw new Error(
                  "SST no longer sets up LiveUpdates access logs",
                );
              }
              return { ...settings, format: LIVE_UPDATES_ACCESS_LOG_FORMAT };
            },
          );
        },
      },
    });
    const authorizeConnection = new sst.aws.Function("AuthorizeConnection", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/authorize-connection.handler",
      environment: {
        USER_POOL_ID: userPoolId,
        CLIENT_IDS: $interpolate`${webClientId},${testClientId}`,
      },
    });
    const signedInConnection = liveUpdates.addAuthorizer("SignedIn", {
      lambda: {
        function: authorizeConnection.arn,
        identitySources: ["route.request.querystring.token"],
      },
    });
    const connect = new sst.aws.Function("Connect", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/connect.handler",
      environment: {
        GAMES_TABLE: gamesTable.name,
        CONNECTIONS_TABLE: connectionsTable.name,
      },
      permissions: [
        { actions: ["dynamodb:GetItem"], resources: [gamesTable.arn] },
        { actions: ["dynamodb:PutItem"], resources: [connectionsTable.arn] },
      ],
    });
    liveUpdates.route("$connect", connect.arn, {
      auth: { lambda: signedInConnection.id },
    });

    const readGamesStream = {
      actions: [
        "dynamodb:DescribeStream",
        "dynamodb:GetRecords",
        "dynamodb:GetShardIterator",
        "dynamodb:ListStreams",
      ],
      resources: [gamesTable.nodes.table.streamArn],
    };
    const announceStones = new sst.aws.Function("AnnounceStones", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/announce-moves.handler",
      environment: {
        CONNECTIONS_TABLE: connectionsTable.name,
        WEBSOCKET_ENDPOINT: liveUpdates.managementEndpoint,
      },
      permissions: [
        { actions: ["dynamodb:Query"], resources: [connectionsTable.arn] },
        {
          actions: ["execute-api:ManageConnections"],
          resources: [
            $interpolate`${liveUpdates.nodes.api.executionArn}/*/*/@connections/*`,
          ],
        },
        readGamesStream,
      ],
    });
    new aws.lambda.EventSourceMapping("RecordedMoves", {
      eventSourceArn: gamesTable.nodes.table.streamArn,
      functionName: announceStones.name,
      startingPosition: "TRIM_HORIZON",
      maximumRecordAgeInSeconds: LONGEST_PUSH_RETRY_SECONDS,
    });

    const notifierEnvironment = {
      NOTIFICATION_SUBSCRIPTIONS_TABLE: notificationSubscriptionsTable.name,
      SITE_URL,
      NOTIFICATION_PUBLIC_KEY: notificationKey("public"),
      NOTIFICATION_PRIVATE_KEY: notificationKey("private"),
    };
    const useNotificationSubscriptions = [
      {
        actions: ["dynamodb:Query"],
        resources: [
          $interpolate`${notificationSubscriptionsTable.arn}/index/*`,
        ],
      },
      {
        actions: ["dynamodb:DeleteItem"],
        resources: [notificationSubscriptionsTable.arn],
      },
    ];
    const sendNotifications = new sst.aws.Function("SendNotifications", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/send-notifications.handler",
      timeout: "1 minute",
      nodejs: { install: ["@pstephenwille/go-game-engine"] },
      environment: notifierEnvironment,
      permissions: [...useNotificationSubscriptions, readGamesStream],
    });
    new aws.lambda.EventSourceMapping("NotifiedMoves", {
      eventSourceArn: gamesTable.nodes.table.streamArn,
      functionName: sendNotifications.name,
      startingPosition: "LATEST",
      maximumRecordAgeInSeconds: LONGEST_NOTIFICATION_RETRY_SECONDS,
      maximumRetryAttempts: MOST_NOTIFICATION_RETRIES,
    });

    const notifyAboutRematch = new sst.aws.Function("NotifyAboutRematch", {
      ...FUNCTION_DEFAULTS,
      handler: "src/lambda/notify-about-rematch.handler",
      timeout: "1 minute",
      environment: notifierEnvironment,
      permissions: useNotificationSubscriptions,
    });
    new aws.lambda.FunctionEventInvokeConfig("RematchNotificationRetries", {
      functionName: notifyAboutRematch.name,
      maximumEventAgeInSeconds: LONGEST_NOTIFICATION_RETRY_SECONDS,
      maximumRetryAttempts: MOST_NOTIFICATION_RETRIES,
    });
    const rematches = new aws.cloudwatch.EventRule("Rematches", {
      name: `${$app.name}-${$app.stage}-Rematches`,
      eventBusName: playersEventBus,
      eventPattern: JSON.stringify({
        source: ["go-game.players"],
        "detail-type": ["RematchOffered", "RematchAccepted", "RematchDeclined"],
      }),
    });
    new aws.lambda.Permission("RematchesInvokeNotifyAboutRematch", {
      action: "lambda:InvokeFunction",
      function: notifyAboutRematch.name,
      principal: "events.amazonaws.com",
      sourceArn: rematches.arn,
    });
    new aws.cloudwatch.EventTarget("RematchesTarget", {
      eventBusName: playersEventBus,
      rule: rematches.name,
      arn: notifyAboutRematch.arn,
    });

    const published = {
      "api-url": api.url,
      "websocket-url": liveUpdates.url,
    };
    for (const [name, value] of Object.entries(published)) {
      new aws.ssm.Parameter(`Published-${name}`, {
        name: `/go-game/${$app.stage}/gameplay/${name}`,
        type: "String",
        value,
      });
    }
  },
});
