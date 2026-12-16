const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const hasRoadmaps = fs.existsSync(path.join(root, "server/routes/skillRoadmapRoutes.js"));
const routeModules = {
  auth: "authRoutes",
  mentor: "mentorRoutes",
  verification: "verificationRoutes",
  admin: "adminRoutes",
  "mentorship-requests": "mentorshipRequestRoutes",
  "anonymous-qa": "anonymousQuestionRoutes",
  availability: "availabilityRoutes",
  sessions: "sessionBookingRoutes",
  notifications: "notificationRoutes",
  ...(hasRoadmaps ? { "skill-roadmaps": "skillRoadmapRoutes" } : {})
};

test("Integration: API mounts are unique, precede the fallback and match the Axios base URL", () => {
  const server = read("server/server.js");
  assert.match(read("client/src/api/axiosClient.js"), /baseURL: import\.meta\.env\.VITE_API_URL \|\| "http:\/\/localhost:5050\/api"/);
  assert.match(server, /process\.env\.PORT \|\| 5050/);
  for (const [prefix, module] of Object.entries(routeModules)) {
    const mount = `app.use("/api/${prefix}", ${module});`;
    assert.equal(server.split(mount).length - 1, 1, mount);
    assert.ok(server.indexOf(mount) < server.indexOf('app.use("/api",'));
  }
  assert.equal((server.match(/startReminderService\(\)/g) || []).length, 1);
});

test("Integration: frontend API calls match mounted backend methods and paths", () => {
  const endpoints = [];
  for (const [prefix, module] of Object.entries(routeModules)) {
    const router = require(`../routes/${module}`);
    for (const layer of router.stack.filter(layer => layer.route)) {
      for (const method of Object.keys(layer.route.methods)) {
        endpoints.push([method, `/${prefix}${layer.route.path === "/" ? "" : layer.route.path}`]);
      }
    }
  }
  const pages = ["FindMentor", "MyRequests", "MentorRequests", "AnonymousQA", "MentorQA", "BookSession", "MySessions", "MentorSessions", "MentorAvailability", "StudentProfile", "MentorProfile", "AlumniJourneys", "MentorVerification", "AdminVerification", "Register"];
  if (hasRoadmaps) pages.push("MentorRoadmaps", "StudentRoadmap");
  let checked = 0;
  for (const file of [...pages.map(name => `client/src/pages/${name}.jsx`), "client/src/components/NotificationBell.jsx", "client/src/context/AuthProvider.jsx"]) {
    const source = read(file);
    const calls = /axiosClient\s*\.\s*(get|post|put|patch|delete)\s*\(\s*(["'`])([^"'`]+)\2/g;
    for (const [, method, , url] of source.matchAll(calls)) {
      // Resolve the actual actions wired to each page's buttons.
      const actions = [...source.matchAll(/(?:handleAction|review)\(\s*[^,]+,\s*"([^"]+)"\s*\)/g)].map(match => match[1]);
      if (url.includes("${action}")) assert.ok(actions.length, `${file}: missing action coverage`);
      const urls = url.includes("${action}")
        ? actions.map(action => url.replace("${action}", action))
        : [url];
      for (const candidate of urls) {
        const parts = candidate.replace(/\$\{[^}]+\}/g, ":id").split("?")[0].split("/");
        assert.ok(endpoints.some(([verb, endpoint]) => {
          const expected = endpoint.split("/");
          return verb === method && expected.length === parts.length &&
            expected.every((part, i) => part.startsWith(":") || part === parts[i]);
        }), `${file}: ${method} ${candidate}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 20, "Expected API calls across all integrated features");
});

test("Integration: dashboard links and session navigation point to registered routes", () => {
  const app = read("client/src/App.jsx");
  const routes = new Set([...app.matchAll(/path="([^"]+)"/g)].map(match => match[1]));
  for (const file of ["client/src/pages/Dashboard.jsx", "client/src/components/Navbar.jsx"]) {
    const source = read(file);
    const targets = [...source.matchAll(/(?:navigate\("|to=")([^"?]+)/g)].map(match => match[1]);
    for (const target of targets) assert.ok(routes.has(target), `${file}: ${target}`);
  }
  assert.match(read("client/src/pages/Dashboard.jsx"), /<NotificationBell\s*\/>/);
  for (const route of ["/anonymous-qa", "/mentor-qa", "/book-session", "/my-sessions", "/mentor-availability", "/mentor-sessions"]) {
    assert.ok(routes.has(route), route);
  }
});

test("Integration: package and lockfile retain runtime dependencies without native bcrypt", () => {
  const pkg = JSON.parse(read("server/package.json"));
  const lock = JSON.parse(read("server/package-lock.json"));
  assert.deepEqual(lock.packages[""].dependencies, pkg.dependencies);
  for (const name of ["bcryptjs", "cors", "dotenv", "express", "jsonwebtoken", "mongoose", "multer", "node-cron"]) {
    assert.ok(pkg.dependencies[name], name);
    assert.ok(lock.packages[`node_modules/${name}`], name);
  }
  assert.equal(pkg.dependencies.bcrypt, undefined);
});

test("Integration: roadmap routes and dashboard actions retain student and verified mentor protection", () => {
  assert.equal(hasRoadmaps, true);
  const app = read("client/src/App.jsx");
  const juniorRoutes = app.slice(app.indexOf('{/* Junior Student'), app.indexOf('{/* Mentor Routes */}'));
  assert.match(juniorRoutes, /ProtectedRoute allowedRoles=\{\["Junior Student"\]\}/);
  assert.match(juniorRoutes, /path="\/my-roadmap"/);
  const mentorRoutes = app.slice(app.indexOf('{/* Verified Mentor Only */}'), app.indexOf('{/* Admin Routes */}'));
  assert.match(mentorRoutes, /allowedRoles=\{MENTOR_ROLES\}/);
  assert.match(mentorRoutes, /requireVerified/);
  assert.match(mentorRoutes, /path="\/mentor-roadmaps"/);
  const dashboard = read("client/src/pages/Dashboard.jsx");
  assert.match(dashboard.slice(dashboard.indexOf('{isJuniorStudent &&'), dashboard.indexOf('{/* Mentor Dashboard */}')), /navigate\("\/my-roadmap"\)/);
  assert.match(dashboard.slice(dashboard.indexOf('{user.verified &&'), dashboard.indexOf('{/* Admin Dashboard */}')), /navigate\("\/mentor-roadmaps"\)/);
});
