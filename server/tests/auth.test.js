// Runs the compiled routes (npm run build first) with the database calls faked.
const test = require("node:test");
const assert = require("node:assert/strict");

process.env.MONGO_URI = "mongodb://unused";
process.env.JWT_SECRET = "test-secret";

const express = require("express");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const Admin = require("../dist/models/admin").default;
const RefreshToken = require("../dist/models/refreshToken").default;
const logsRepository = require("../dist/repository/logsRepository").default;
const authRouter = require("../dist/router/auth").default;
const adminRouter = require("../dist/router/admin").default;

const PASSWORD = "test-password-123";

const account = {
  _id: "64b000000000000000000001",
  first_name: "Test",
  last_name: "Admin",
  username: "tester",
  email: "tester@example.test",
  password: bcrypt.hashSync(PASSWORD, 4),
  isOtpVerified: true,
  approvalStatus: "approved",
  isDeleted: false,
};

// Mongoose queries are both awaitable and have .exec(); this fakes both.
const query = (value) => ({
  exec: async () => value,
  session: async () => value,
  then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
});

let baseUrl;
let server;
let deletedSessions;

test.before(async () => {
  const app = express();
  app.use(cookieParser());
  app.use(express.json());
  app.use("/auth", authRouter);
  app.use("/admin", adminRouter);
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => server.close());

test.beforeEach((t) => {
  account.isDeleted = false;
  deletedSessions = [];
  t.mock.method(Admin, "findOne", () => query(account));
  t.mock.method(Admin, "findById", () => query(account));
  t.mock.method(Admin, "updateOne", () => query({}));
  t.mock.method(Admin.prototype, "save", async function () {
    return this;
  });
  t.mock.method(RefreshToken, "create", async () => ({}));
  t.mock.method(RefreshToken, "findOne", () =>
    query({ admin: account._id, family: "family", expiresAt: new Date(Date.now() + 60_000) })
  );
  t.mock.method(RefreshToken, "findOneAndUpdate", () => query({}));
  t.mock.method(RefreshToken, "deleteMany", (filter) => {
    deletedSessions.push(filter);
    return query({});
  });
  t.mock.method(logsRepository, "logAction", async () => ({}));
});

const send = (method, path, { body, cookie } = {}) =>
  fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body && { "content-type": "application/json" }),
      ...(cookie && { cookie }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });

const login = (password = PASSWORD) =>
  send("POST", "/auth/login", { body: { username: account.username, password } });

const accessCookie = () => `access_token=${jwt.sign({ id: account._id }, process.env.JWT_SECRET)}`;

test("an active admin can log in, refresh and read their session", async () => {
  const loggedIn = await login();
  assert.equal(loggedIn.status, 200);
  assert.equal(loggedIn.headers.getSetCookie().length, 2);

  const refreshed = await send("POST", "/auth/refresh", { cookie: "refresh_token=token" });
  assert.equal(refreshed.status, 200);

  const me = await send("GET", "/auth/me", { cookie: accessCookie() });
  assert.equal(me.status, 200);
});

test("a deactivated admin cannot log in", async () => {
  account.isDeleted = true;

  const res = await login();

  assert.equal(res.status, 403);
  assert.equal((await res.json()).reason, "account_deactivated");
  assert.deepEqual(res.headers.getSetCookie(), []);
});

test("a wrong password does not reveal that the account is deactivated", async () => {
  account.isDeleted = true;

  const res = await login("wrong-password");

  assert.equal(res.status, 401);
});

test("a deactivated admin cannot refresh a session", async () => {
  account.isDeleted = true;

  const res = await send("POST", "/auth/refresh", { cookie: "refresh_token=token" });

  assert.equal(res.status, 401);
  assert.deepEqual(deletedSessions, [{ family: "family" }]);
});

test("a deactivated admin's unexpired access token is rejected", async () => {
  account.isDeleted = true;

  const res = await send("GET", "/auth/me", { cookie: accessCookie() });

  assert.equal(res.status, 401);
});

test("deactivating an admin ends their sessions", async () => {
  const res = await send("PATCH", `/admin/${account._id}`, { cookie: accessCookie() });

  assert.equal(res.status, 204);
  assert.deepEqual(deletedSessions, [{ admin: account._id }]);
});

test("registering never returns the password or its hash", async () => {
  const res = await send("POST", "/auth/register", {
    body: {
      first_name: "New",
      last_name: "Person",
      username: "newperson",
      email: "new@example.test",
      password: PASSWORD,
    },
  });

  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), {
    first_name: "New",
    last_name: "Person",
    username: "newperson",
    email: "new@example.test",
  });
});
