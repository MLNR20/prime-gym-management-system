// Runs the real src/data/api.ts against a fake API.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axios = require("axios");
const ts = require("typescript");

const source = readFileSync(new URL("../src/data/api.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
}).outputText;

// An API whose access token has expired until /auth/refresh succeeds.
async function fakeApi(t, { refreshTokenValid }) {
  const calls = [];
  let hasAccessToken = false;

  const server = createServer((req, res) => {
    calls.push(req.url);
    if (req.url === "/auth/refresh") hasAccessToken = refreshTokenValid;
    res.writeHead(hasAccessToken ? 200 : 401, { "content-type": "application/json" });
    res.end("{}");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  const API_URL = `http://127.0.0.1:${server.address().port}`;
  const module = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (name) => (name === "axios" ? axios : { API_URL }),
    module,
    module.exports
  );

  return { api: module.exports.default, calls };
}

test("loading the app with an expired access token restores the session", async (t) => {
  const { api, calls } = await fakeApi(t, { refreshTokenValid: true });

  const res = await api.get("/auth/me");

  assert.equal(res.status, 200);
  assert.deepEqual(calls, ["/auth/me", "/auth/refresh", "/auth/me"]);
});

test("an expired refresh token leaves the user logged out after one try", async (t) => {
  const { api, calls } = await fakeApi(t, { refreshTokenValid: false });

  await assert.rejects(api.get("/auth/me"));

  assert.deepEqual(calls, ["/auth/me", "/auth/refresh"]);
});

test("a failed login does not try to refresh", async (t) => {
  const { api, calls } = await fakeApi(t, { refreshTokenValid: true });

  await assert.rejects(api.post("/auth/login", {}));

  assert.deepEqual(calls, ["/auth/login"]);
});
