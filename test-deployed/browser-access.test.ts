import { expect, test } from "vitest";
import { findDeployment } from "./deployment.ts";

test.each([
  ["POST", "/games"],
  ["PUT", "/notification-subscription"],
  ["DELETE", "/notification-subscription"],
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

test("the API names the headers a browser may send, because Firefox will stop letting a wildcard cover authorization", async () => {
  const { apiUrl } = await findDeployment();

  const preflight = await fetch(`${apiUrl}/games`, {
    method: "OPTIONS",
    headers: {
      origin: "https://example.com",
      "access-control-request-method": "POST",
      "access-control-request-headers": "authorization,content-type",
    },
  });

  const allowedHeaders =
    preflight.headers
      .get("access-control-allow-headers")
      ?.split(",")
      .map((header) => header.trim()) ?? [];
  expect(allowedHeaders).toEqual(
    expect.arrayContaining(["authorization", "content-type"]),
  );
});
