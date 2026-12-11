import { expect, test } from "vitest";
import { findDeployment } from "./deployment.ts";

test.each([
  ["POST", "/games"],
  ["PUT", "/alert-subscription"],
  ["DELETE", "/alert-subscription"],
])("a browser may %s %s from another site", async (method, path) => {
  const { apiUrl } = await findDeployment();

  const preflight = await fetch(`${apiUrl}${path}`, {
    method: "OPTIONS",
    headers: {
      origin: "https://example.com",
      "access-control-request-method": method,
      "access-control-request-headers": "authorization,content-type",
    },
  });

  expect(preflight.ok).toBe(true);
  expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
});
