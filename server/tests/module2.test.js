const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../models/User");
const Request = require("../models/MentorshipRequest");
const Question = require("../models/AnonymousQuestion");
const requests = require("../controllers/mentorshipRequestController");
const search = require("../controllers/mentorSearchController");
const qa = require("../controllers/anonymousQuestionController");
const routes = require("../routes/mentorshipRequestRoutes");
const qaRoutes = require("../routes/anonymousQuestionRoutes");
const protect = require("../middleware/authMiddleware");

const id = () => new mongoose.Types.ObjectId().toString();
const student = { _id: id(), role: "Junior Student" };
const mentor = { _id: id(), role: "Alumni", verified: true };
const invoke = async (handler, req) => {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler(req, res);
  return res;
};

test("Module 2: mentor directory keeps filtered search and JWT protection", () => {
  assert.equal(routes.stack[0].handle, protect);
  const route = routes.stack.find(layer => layer.route?.path === "/mentors").route;
  assert.equal(route.stack[0].handle, search.getMentors);
  assert.equal(qaRoutes.stack[0].handle, protect);
});

test("Module 2: search retains verified mentors, filters and safe public projection", async t => {
  t.mock.method(User, "aggregate", async pipeline => {
    assert.equal(pipeline[0].$match.verified, true);
    const filters = pipeline.find(item => item.$match?.directoryDepartment).$match;
    assert.equal(filters.directoryDepartment.$regex, "CSE");
    assert.equal(filters.directorySkills.$in[0].test("C++"), true);
    assert.equal(filters["mentorProfile.weeklyAvailability"].$elemMatch.day, "Monday");
    assert.equal(pipeline.find(item => item.$project).$project.password, undefined);
    return [{ _id: mentor._id, name: "Mentor" }];
  });
  const res = await invoke(search.getMentors, { query: { department: "CSE", skill: "C++", availabilityDay: "Monday" } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.mentors.length, 1);
});

test("Module 2: invalid mentor search filters return 400", async () => {
  for (const query of [{ skill: [] }, { mentorType: "Admin" }, { availabilityDay: "Never" }, { availabilityStartTime: "09:00" }]) {
    assert.equal((await invoke(search.getMentors, { query })).statusCode, 400);
  }
});

test("Module 2: sending a request preserves verified mentor lookup and pending duplicate checks", async t => {
  t.mock.method(User, "findOne", async filter => { assert.equal(filter.verified, true); return mentor; });
  t.mock.method(Request, "findOne", async filter => {
    assert.deepEqual(filter, { junior: student._id, mentor: mentor._id, status: "Pending" });
    return null;
  });
  t.mock.method(Request, "create", async data => {
    assert.equal(data.goalStatement, "Learn JavaScript");
    const doc = new Request(data);
    await doc.validate();
    return doc;
  });
  const res = await invoke(requests.sendRequest, {
    user: student, body: { mentor: mentor._id, reason: " Need guidance ", goal: " Learn JavaScript " }
  });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.request.status, "Pending");
});

test("Module 2: duplicate pending requests return 409", async t => {
  t.mock.method(User, "findOne", async () => mentor);
  t.mock.method(Request, "findOne", async () => ({ _id: id() }));
  const res = await invoke(requests.sendRequest, { user: student, body: { mentor: mentor._id, reason: "Help", goalStatement: "Learn" } });
  assert.equal(res.statusCode, 409);
});

for (const [handler, status] of [[requests.acceptRequest, "Accepted"], [requests.declineRequest, "Declined"]]) {
  test(`Module 2: only the assigned mentor can set request status to ${status}`, async t => {
    const requestId = id();
    let saved = false;
    const doc = { status: "Pending", save: async () => { saved = true; } };
    const find = t.mock.method(Request, "findOne", async filter => {
      assert.deepEqual(filter, { _id: requestId, mentor: mentor._id, status: "Pending" });
      return doc;
    });
    const req = { user: mentor, params: { id: requestId } };
    assert.equal((await invoke(handler, req)).statusCode, 200);
    assert.equal(doc.status, status);
    assert.equal(saved, true);
    find.mock.mockImplementation(async () => null);
    assert.equal((await invoke(handler, req)).statusCode, 404);
    assert.equal((await invoke(handler, { ...req, user: { ...mentor, verified: false } })).statusCode, 403);
  });
}

test("Module 2: request lists remain scoped to the logged-in student or mentor", async t => {
  const filters = [];
  t.mock.method(Request, "find", filter => {
    filters.push(filter);
    const query = { populate: () => query, sort: async () => [] };
    return query;
  });
  assert.equal((await invoke(requests.getMyRequests, { user: student })).statusCode, 200);
  assert.equal((await invoke(requests.getReceivedRequests, { user: mentor })).statusCode, 200);
  assert.deepEqual(filters, [{ junior: student._id }, { mentor: mentor._id }]);
});

test("Module 2: suggestion and forwarding retain verified mentor and student ownership checks", async t => {
  const requestId = id();
  const alternative = { _id: id() };
  const doc = { status: "Pending", reason: "Guidance", goalStatement: "Career", save: async () => {} };
  let stage = "suggest";
  t.mock.method(Request, "findOne", async filter => {
    if (stage === "suggest") assert.deepEqual(filter, { _id: requestId, mentor: mentor._id, status: "Pending" });
    else if (filter._id) assert.deepEqual(filter, { _id: requestId, junior: student._id, status: "Suggested" });
    else return null;
    return doc;
  });
  t.mock.method(User, "findOne", async filter => { assert.equal(filter.verified, true); return alternative; });
  t.mock.method(Request, "create", async data => { assert.equal(data.junior, student._id); return data; });
  assert.equal((await invoke(requests.suggestMentor, { user: mentor, params: { id: requestId }, body: { suggestedMentor: alternative._id } })).statusCode, 200);
  assert.equal(doc.status, "Suggested");
  stage = "forward";
  assert.equal((await invoke(requests.forwardRequest, { user: student, params: { id: requestId } })).statusCode, 201);
  assert.equal(doc.status, "Forwarded");
});

test("Module 2: anonymous question creation never exposes author IDs", async t => {
  t.mock.method(Question, "create", async data => {
    assert.equal(data.questioner, student._id);
    const doc = new Question(data);
    await doc.validate();
    return doc;
  });
  const res = await invoke(qa.createQuestion, { user: student, body: { question: "How can I plan my career?", category: "Career" } });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.question.questioner, undefined);
  assert.equal(res.body.question.answeredBy, undefined);
  assert.equal((await invoke(qa.createQuestion, { user: mentor, body: {} })).statusCode, 403);
});

test("Module 2: question lists retain private ownership and verified mentor access", async t => {
  const filters = [];
  t.mock.method(Question, "find", filter => {
    filters.push(filter);
    const query = { select: () => query, sort: () => query, limit: async () => [{ questioner: student._id, answeredBy: mentor._id }] };
    return query;
  });
  const mine = await invoke(qa.getMyQuestions, { user: student });
  const open = await invoke(qa.getOpenQuestions, { user: mentor });
  assert.deepEqual(filters, [{ questioner: student._id }, { status: "Open" }]);
  assert.equal(mine.body.questions[0].questioner, undefined);
  assert.equal(open.body.questions[0].answeredBy, undefined);
  assert.equal((await invoke(qa.getOpenQuestions, { user: { ...mentor, verified: false } })).statusCode, 403);
});

test("Module 2: verified mentors answer only open questions, with timestamp and anonymity", async t => {
  const questionId = id();
  t.mock.method(Question, "findOneAndUpdate", (filter, update, options) => {
    assert.deepEqual(filter, { _id: questionId, status: "Open" });
    assert.equal(update.$set.answeredBy, mentor._id);
    assert.ok(update.$set.answeredAt instanceof Date);
    assert.equal(options.runValidators, true);
    return { select: async () => ({ _id: questionId, ...update.$set }) };
  });
  const res = await invoke(qa.answerQuestion, { user: mentor, params: { id: questionId }, body: { answer: "Start with JavaScript." } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.question.status, "Answered");
  assert.equal(res.body.question.answeredBy, undefined);
});
