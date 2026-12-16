const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const MentorProfile = require("../models/MentorProfile");
const { createMentorProfile, updateMentorProfile } = require("../controllers/mentorController");

const invoke = async (handler, user, body) => {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(data) { this.body = data; return this; } };
  await handler({ user, body }, res);
  return res;
};

for (const handler of [createMentorProfile, updateMentorProfile]) {
  test(`Mentor profile: ${handler.name} rejects absent bodies without server errors`, async t => {
    t.mock.method(console, "error", () => {});
    const user = { _id: new mongoose.Types.ObjectId(), role: "Alumni" };
    for (const body of [undefined, null]) {
      assert.equal((await invoke(handler, user, body)).statusCode, 400);
    }
    assert.equal((await invoke(handler, { ...user, role: "Junior Student" }, {})).statusCode, 403);
  });
}

for (const role of ["Alumni", "Industry Expert"]) {
  test(`Mentor profile: ${role} career years survive create, update and schema reload`, async t => {
    const user = { _id: new mongoose.Types.ObjectId(), role };
    const body = {
      department: " CSE ", careerJourney: [{
        stage: "Job", organization: " Example ", role: " Engineer ",
        startYear: 2020, endYear: 2023, description: " Learned teamwork "
      }]
    };
    let stored;
    t.mock.method(MentorProfile, "findOne", async () => null);
    t.mock.method(MentorProfile, "create", async data => {
      const doc = new MentorProfile(data);
      await doc.validate();
      stored = doc.toObject();
      return doc;
    });
    assert.equal((await invoke(createMentorProfile, user, body)).statusCode, 201);
    t.mock.method(MentorProfile, "findOneAndUpdate", async (filter, update, options) => {
      assert.equal(filter.userId, user._id);
      assert.equal(options.returnDocument, "after");
      assert.equal(options.runValidators, true);
      const doc = new MentorProfile({ ...stored, ...update.$set });
      await doc.validate();
      stored = doc.toObject();
      return doc;
    });
    const updated = await invoke(updateMentorProfile, user, {
      ...body, careerJourney: [{ ...body.careerJourney[0], endYear: 2024 }]
    });
    assert.equal(updated.statusCode, 200);
    const entry = MentorProfile.hydrate(stored).careerJourney[0];
    assert.equal(entry.startYear, 2020);
    assert.equal(entry.endYear, 2024);
    assert.equal(entry.organization, "Example");
    assert.equal(updated.body.profile.careerJourney[0].endYear, 2024);
  });
}
