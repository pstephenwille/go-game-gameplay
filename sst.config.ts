/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app() {
    return {
      name: "go-game-gameplay",
      home: "aws",
      removal: "retain",
      providers: { aws: { region: "us-east-1" } },
    };
  },
  async run() {},
});
