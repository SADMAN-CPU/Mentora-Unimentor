const { test } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { registerUser, loginUser } = require("../controllers/authController");

const invoke = async (handler, body) => {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; return this; } };
  await handler({ body }, res);
  return res;
};

for (const handler of [registerUser, loginUser]) {
  test(`Auth: ${handler.name} rejects missing request bodies with 400`, async t => {
    t.mock.method(console, "error", () => {});
    for (const body of [undefined, null, {}]) {
      assert.equal((await invoke(handler, body)).statusCode, 400);
    }
  });
}

test("Auth: registration rejects blank names and invalid departments before database writes", async t => {
  const lookup = t.mock.method(User, "findOne", async () => null);
  t.mock.method(console, "error", () => {});
  for (const extra of [{ name: "   " }, { department: {} }]) {
    const response = await invoke(registerUser, {
      name: "Test Student", email: "student@example.com", password: "Example123!",
      role: "Junior Student", ...extra
    });
    assert.equal(response.statusCode, 400);
  }
  assert.equal(lookup.mock.callCount(), 0);
});

test("Auth: registration normalizes email, hashes passwords and cannot create admins", async t => {
  t.mock.method(User, "findOne", async filter => {
    assert.equal(filter.email, "student@example.com");
    return null;
  });
  t.mock.method(User, "create", async data => {
    assert.equal(data.name, "Test Student");
    assert.equal(await bcrypt.compare("Example123!", data.password), true);
    return { _id: "test-user", ...data };
  });
  const body = { name: " Test Student ", email: " STUDENT@example.com ", password: "Example123!", role: "Junior Student" };
  const registered = await invoke(registerUser, body);
  assert.equal(registered.statusCode, 201);
  assert.equal(registered.body.user.password, undefined);
  assert.equal((await invoke(registerUser, { ...body, role: "Admin" })).statusCode, 400);
});

test("Auth: login rejects incorrect passwords and returns a verifiable JWT for valid credentials", async t => {
  const secret = "isolated-auth-test-secret";
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const password = await bcrypt.hash("Example123!", 4);
  t.mock.method(User, "findOne", async filter => {
    assert.equal(filter.email, "student@example.com");
    return { _id: "test-user", email: filter.email, password, role: "Junior Student" };
  });
  const body = { email: " STUDENT@example.com ", password: "incorrect" };
  assert.equal((await invoke(loginUser, body)).statusCode, 401);
  const loggedIn = await invoke(loginUser, { ...body, password: "Example123!" });
  assert.equal(loggedIn.statusCode, 200);
  assert.equal(jwt.verify(loggedIn.body.token, secret).userId, "test-user");
  assert.equal(loggedIn.body.user.password, undefined);
});
