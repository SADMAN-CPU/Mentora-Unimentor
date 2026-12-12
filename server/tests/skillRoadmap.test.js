const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const SkillRoadmap = require("../models/SkillRoadmap");
const MentorshipRequest = require("../models/MentorshipRequest");
const controller = require("../controllers/skillRoadmapController");
const profile = require("../controllers/profileController");
const protect = require("../middleware/authMiddleware");
const routes = require("../routes/skillRoadmapRoutes");

// Real Mongoose validation and controller logic; only database operations are mocked.
const id = () => new mongoose.Types.ObjectId().toString();
const mentor = { _id: id(), role: "Alumni", verified: true };
const student = { _id: id(), role: "Junior Student", name: "Student", careerGoal: "Build software" };
const requestId = id();
const semesters = () => [{
  semesterNumber: 1,
  title: " Foundations ",
  milestones: [{ title: " Learn JavaScript ", skills: [" JavaScript ", ""], dueDate: "2028-02-29" }]
}];
const createBody = () => ({ mentorshipRequestId: requestId, semesters: semesters() });
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; }
});
const invoke = async (handler, req) => {
  const res = response();
  await handler(req, res);
  return res;
};
const acceptedRequest = () => ({ _id: requestId, junior: student, goalStatement: "Fallback goal" });
const mockAccepted = (t, result = acceptedRequest()) => {
  t.mock.method(MentorshipRequest, "findOne", filter => {
    assert.deepEqual(filter, { _id: requestId, mentor: mentor._id, status: "Accepted" });
    return { populate: () => Promise.resolve(result) };
  });
};
const roadmapData = () => ({
  mentorshipRequest: requestId, student: student._id, mentor: mentor._id, semesters: semesters()
});

for (const goal of [undefined, null, 42, {}, "", "   ", "x".repeat(151)]) {
  test(`profile rejects invalid career goal ${JSON.stringify(goal)}`, async t => {
    const update = t.mock.method(User, "findByIdAndUpdate", () => assert.fail("Must not write invalid input"));
    const res = await invoke(profile.updateMyProfile, {
      user: student, body: { skills: [], interests: [], careerGoal: goal }
    });
    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, /career goal/i);
    assert.equal(update.mock.callCount(), 0);
  });
}

for (const goal of ["Become a Software Engineer", "Become a Robotics Engineer", "x".repeat(150)]) {
  test(`profile saves and reloads a ${goal.length}-character preset/custom goal`, async t => {
    let saved;
    t.mock.method(User, "findByIdAndUpdate", (userId, update, options) => {
      assert.equal(userId, student._id);
      assert.deepEqual(options, { new: true, runValidators: true });
      saved = { ...student, ...update.$set };
      return { select: selection => {
        assert.equal(selection, "-password");
        return Promise.resolve(saved);
      } };
    });
    const res = await invoke(profile.updateMyProfile, {
      user: student, body: { skills: [" JS "], interests: [" Web "], careerGoal: ` ${goal} ` }
    });
    assert.equal(res.statusCode, 200);
    assert.equal(saved.careerGoal, goal);
    assert.deepEqual(saved.skills, ["JS"]);
    const reload = await invoke(profile.getMyProfile, { user: saved });
    assert.equal(reload.body.user.careerGoal, goal);
  });
}

test("profile rejects non-students and malformed profile arrays", async () => {
  assert.equal((await invoke(profile.updateMyProfile, { user: mentor, body: {} })).statusCode, 403);
  for (const body of [undefined, {}, { skills: [3], interests: [], careerGoal: "Web" }]) {
    assert.equal((await invoke(profile.updateMyProfile, { user: student, body })).statusCode, 400);
  }
});

test("user schema allows registration before goal selection but rejects invalid selected goals", () => {
  const base = { name: "Student", email: "student@example.test", password: "hashed" };
  assert.equal(new User(base).validateSync(), undefined);
  for (const careerGoal of ["", "   ", null, "x".repeat(151)]) {
    assert.ok(new User({ ...base, careerGoal }).validateSync().errors.careerGoal);
  }
  assert.equal(new User({ ...base, careerGoal: "x".repeat(150) }).validateSync(), undefined);
});

for (const user of [
  { role: "Junior Student", verified: true },
  { role: "Admin", verified: true },
  { role: "Alumni", verified: false },
  { role: "Industry Expert", verified: "true" }
]) {
  test(`mentor endpoints reject ${user.role} with verification ${user.verified}`, async () => {
    for (const handler of [controller.createRoadmap, controller.getMentorRoadmaps]) {
      assert.equal((await invoke(handler, { user, body: createBody() })).statusCode, 403);
    }
  });
}

const invalidSemesters = [
  ["missing semesters", undefined], ["empty semesters", []],
  ["too many semesters", Array.from({ length: 13 }, (_, i) => ({ ...semesters()[0], semesterNumber: i + 1 }))],
  ["null semester", [null]], ["primitive semester", [1]],
  ["duplicate semesters", [semesters()[0], semesters()[0]]],
  ...[0, 13, 1.5, true, null, {}, "bad"].map(number => [
    `invalid number ${JSON.stringify(number)}`, [{ ...semesters()[0], semesterNumber: number }]
  ]),
  ["blank semester title", [{ ...semesters()[0], title: "  " }]],
  ["long semester title", [{ ...semesters()[0], title: "x".repeat(101) }]],
  ["no milestones", [{ ...semesters()[0], milestones: [] }]],
  ["too many milestones", [{ ...semesters()[0], milestones: Array(31).fill({ title: "Task" }) }]],
  ...[null, 1, { title: " " }, { title: "x".repeat(151) },
    { title: "Task", skills: "JS" }, { title: "Task", skills: [2] },
    { title: "Task", description: "x".repeat(1001) }, { title: "Task", description: {} },
    ...[false, 0, {}, "invalid", "2027-02-29", "2028-02-30", "2028-13-01"].map(dueDate => ({ title: "Task", dueDate }))
  ].map((milestone, i) => [`invalid milestone ${i + 1}`, [{ ...semesters()[0], milestones: [milestone] }]])
];

for (const [label, value] of invalidSemesters) {
  test(`roadmap rejects ${label}`, async t => {
    t.mock.method(MentorshipRequest, "findOne", () => assert.fail("Invalid input must not query relationships"));
    const res = await invoke(controller.createRoadmap, {
      user: mentor, body: { ...createBody(), semesters: value }
    });
    assert.equal(res.statusCode, 400);
    assert.ok(res.body.message);
  });
}

test("roadmap rejects missing bodies and invalid request IDs", async () => {
  for (const body of [undefined, null, {}, { ...createBody(), mentorshipRequestId: "bad" },
    { ...createBody(), mentorshipRequestId: 42 }]) {
    assert.equal((await invoke(controller.createRoadmap, { user: mentor, body })).statusCode, 400);
  }
});

for (const role of ["Senior Student", "Alumni", "Industry Expert"]) {
  test(`verified ${role} assigns a normalized roadmap to an accepted student`, async t => {
    mockAccepted(t);
    t.mock.method(SkillRoadmap, "findOne", async filter => {
      assert.deepEqual(filter, { mentorshipRequest: requestId });
      return null;
    });
    t.mock.method(SkillRoadmap, "create", async data => {
      const doc = new SkillRoadmap(data);
      await doc.validate();
      return doc;
    });
    const body = createBody();
    body.semesters = [{ ...semesters()[0], semesterNumber: 12 }, semesters()[0]];
    body.semesters[0].milestones[0].completed = true;
    const res = await invoke(controller.createRoadmap, { user: { ...mentor, role }, body });
    assert.equal(res.statusCode, 201);
    const saved = res.body.roadmap;
    assert.equal(String(saved.student), student._id);
    assert.equal(String(saved.mentor), mentor._id);
    assert.equal(saved.careerGoalSnapshot, student.careerGoal);
    assert.deepEqual(saved.semesters.map(s => s.semesterNumber), [1, 12]);
    assert.equal(saved.semesters[0].title, "Foundations");
    const milestone = saved.semesters[0].milestones[0];
    assert.equal(milestone.title, "Learn JavaScript");
    assert.deepEqual([...milestone.skills], ["JavaScript"]);
    assert.equal(milestone.completed, false);
    assert.equal(milestone.completedAt, null);
    assert.equal(milestone.dueDate.toISOString(), "2028-02-29T00:00:00.000Z");
  });
}

for (const relationship of [
  { mentor: id(), status: "Accepted" },
  { mentor: mentor._id, status: "Pending" },
  { mentor: mentor._id, status: "Declined" },
  { mentor: mentor._id, status: "Forwarded" }
]) {
  test(`rejects relationship with ${relationship.status} status / mentor ${relationship.mentor}`, async t => {
    t.mock.method(MentorshipRequest, "findOne", filter => ({ populate: async () =>
      filter.mentor === relationship.mentor && filter.status === relationship.status ? acceptedRequest() : null
    }));
    t.mock.method(SkillRoadmap, "create", () => assert.fail("Unauthorized relationship must not create"));
    assert.equal((await invoke(controller.createRoadmap, { user: mentor, body: createBody() })).statusCode, 404);
  });
}

test("deleted accepted student returns 404", async t => {
  mockAccepted(t, { ...acceptedRequest(), junior: null });
  assert.equal((await invoke(controller.createRoadmap, { user: mentor, body: createBody() })).statusCode, 404);
});

test("duplicate assignment and concurrent duplicate insert return 409", async t => {
  mockAccepted(t);
  const existing = t.mock.method(SkillRoadmap, "findOne", async () => ({ _id: id() }));
  assert.equal((await invoke(controller.createRoadmap, { user: mentor, body: createBody() })).statusCode, 409);
  existing.mock.mockImplementation(async () => null);
  t.mock.method(SkillRoadmap, "create", async () => { throw Object.assign(new Error("duplicate"), { code: 11000 }); });
  t.mock.method(console, "error", () => {});
  assert.equal((await invoke(controller.createRoadmap, { user: mentor, body: createBody() })).statusCode, 409);
  assert.ok(SkillRoadmap.schema.indexes().some(([keys, options]) => keys.mentorshipRequest === 1 && options.unique));
});

test("roadmap schema enforces semester/milestone limits and unique integer numbers", () => {
  for (const value of [[], Array(13).fill(semesters()[0]),
    [semesters()[0], semesters()[0]], [{ ...semesters()[0], semesterNumber: 1.5 }],
    [{ ...semesters()[0], milestones: [] }],
    [{ ...semesters()[0], milestones: Array(31).fill({ title: "Task" }) }]]) {
    assert.ok(new SkillRoadmap({ ...roadmapData(), semesters: value }).validateSync());
  }
  const maxSemesters = Array.from({ length: 12 }, (_, i) => ({
    semesterNumber: i + 1, title: "Semester", milestones: Array(30).fill({ title: "Task" })
  }));
  assert.equal(new SkillRoadmap({ ...roadmapData(), semesters: maxSemesters }).validateSync(), undefined);
});

test("list endpoints filter by authenticated owner, ignoring query-supplied IDs", async t => {
  const filters = [];
  t.mock.method(SkillRoadmap, "find", filter => {
    filters.push(filter);
    return { populate: () => ({ sort: async () => [] }) };
  });
  const query = { student: id(), mentor: id() };
  assert.equal((await invoke(controller.getMyRoadmaps, { user: student, query })).statusCode, 200);
  assert.equal((await invoke(controller.getMentorRoadmaps, { user: mentor, query })).statusCode, 200);
  assert.deepEqual(filters, [{ student: student._id }, { mentor: mentor._id }]);
  assert.equal((await invoke(controller.getMyRoadmaps, { user: mentor })).statusCode, 403);
});

test("list database failures return errors, not empty success responses", async t => {
  t.mock.method(SkillRoadmap, "find", () => { throw new Error("Database unavailable"); });
  for (const [handler, user] of [[controller.getMyRoadmaps, student], [controller.getMentorRoadmaps, mentor]]) {
    const res = await invoke(handler, { user });
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.roadmaps, undefined);
  }
});

test("progress rejects wrong roles, invalid IDs and non-boolean values", async () => {
  const params = { roadmapId: id(), milestoneId: id() };
  assert.equal((await invoke(controller.updateMilestoneProgress, { user: mentor, params, body: {} })).statusCode, 403);
  for (const badParams of [{ ...params, roadmapId: "bad" }, { ...params, milestoneId: "bad" }]) {
    assert.equal((await invoke(controller.updateMilestoneProgress, {
      user: student, params: badParams, body: { completed: true }
    })).statusCode, 400);
  }
  for (const body of [undefined, {}, { completed: "true" }, { completed: 1 }]) {
    assert.equal((await invoke(controller.updateMilestoneProgress, { user: student, params, body })).statusCode, 400);
  }
});

test("students cannot update another student's roadmap", async t => {
  const params = { roadmapId: id(), milestoneId: id() };
  t.mock.method(SkillRoadmap, "findOne", async filter => {
    assert.deepEqual(filter, { _id: params.roadmapId, student: student._id });
    return null;
  });
  assert.equal((await invoke(controller.updateMilestoneProgress, {
    user: student, params, body: { completed: true, student: id() }
  })).statusCode, 404);
});

test("unknown milestone returns 404 without saving", async t => {
  const doc = new SkillRoadmap(roadmapData());
  t.mock.method(SkillRoadmap, "findOne", async () => doc);
  t.mock.method(doc, "save", () => assert.fail("Unknown milestone must not save"));
  const res = await invoke(controller.updateMilestoneProgress, {
    user: student, params: { roadmapId: String(doc._id), milestoneId: id() }, body: { completed: true }
  });
  assert.equal(res.statusCode, 404);
});

test("complete, retry and uncomplete persist timestamps across fresh reads", async t => {
  let stored = new SkillRoadmap(roadmapData()).toObject();
  const params = { roadmapId: String(stored._id), milestoneId: String(stored.semesters[0].milestones[0]._id) };
  let saves = 0;
  t.mock.method(SkillRoadmap, "findOne", async filter => {
    assert.deepEqual(filter, { _id: params.roadmapId, student: student._id });
    const doc = SkillRoadmap.hydrate(stored);
    doc.save = async () => { await doc.validate(); stored = doc.toObject(); saves++; return doc; };
    return doc;
  });
  t.mock.method(SkillRoadmap, "find", filter => {
    assert.deepEqual(filter, { student: student._id });
    return { populate: () => ({ sort: async () => [SkillRoadmap.hydrate(stored)] }) };
  });
  const update = completed => invoke(controller.updateMilestoneProgress, { user: student, params, body: { completed } });
  const before = Date.now();
  assert.equal((await update(true)).statusCode, 200);
  const completedAt = stored.semesters[0].milestones[0].completedAt;
  assert.ok(completedAt.getTime() >= before && completedAt.getTime() <= Date.now());
  assert.equal((await update(true)).statusCode, 200);
  assert.equal(stored.semesters[0].milestones[0].completedAt.getTime(), completedAt.getTime());
  let reload = await invoke(controller.getMyRoadmaps, { user: student });
  assert.equal(reload.body.roadmaps[0].semesters[0].milestones[0].completed, true);
  assert.equal((await update(false)).statusCode, 200);
  reload = await invoke(controller.getMyRoadmaps, { user: student });
  const milestone = reload.body.roadmaps[0].semesters[0].milestones[0];
  assert.equal(milestone.completed, false);
  assert.equal(milestone.completedAt, null);
  assert.equal(saves, 3);
});

test("JWT middleware rejects absent, invalid and expired tokens and restores the current user", async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "module3-test-secret-not-for-production";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  const expired = jwt.sign({ userId: student._id }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const authorization of [undefined, "Basic anything", "Bearer invalid", `Bearer ${expired}`]) {
    const res = response();
    await protect({ headers: { authorization } }, res, () => assert.fail("Must reject token"));
    assert.equal(res.statusCode, 401);
  }
  const lookup = t.mock.method(User, "findById", userId => {
    assert.equal(userId, student._id);
    return { select: selection => { assert.equal(selection, "-password"); return Promise.resolve(student); } };
  });
  const token = jwt.sign({ userId: student._id }, process.env.JWT_SECRET, { expiresIn: "1m" });
  const req = { headers: { authorization: `Bearer ${token}` } };
  let called = false;
  await protect(req, response(), () => { called = true; });
  assert.equal(called, true);
  assert.equal(req.user, student);
  lookup.mock.mockImplementation(() => ({ select: async () => null }));
  const res = response();
  await protect(req, res, () => assert.fail("Deleted user must be rejected"));
  assert.equal(res.statusCode, 401);
});

test("all roadmap routes are mounted behind the existing JWT middleware", () => {
  assert.equal(routes.stack[0].handle, protect);
  assert.deepEqual(routes.stack.filter(layer => layer.route).map(layer => [layer.route.path, Object.keys(layer.route.methods)[0]]), [
    ["/", "post"], ["/mentor", "get"], ["/my", "get"], ["/:roadmapId/milestones/:milestoneId/progress", "patch"]
  ]);
});
