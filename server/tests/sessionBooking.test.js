const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const cron = require("node-cron");
const User = require("../models/User");
const Slot = require("../models/AvailabilitySlot");
const Booking = require("../models/SessionBooking");
const Notification = require("../models/Notification");
const availability = require("../controllers/availabilityController");
const sessions = require("../controllers/sessionBookingController");
const notifications = require("../controllers/notificationController");
const startReminderService = require("../services/reminderService");
const protect = require("../middleware/authMiddleware");

const id = () => new mongoose.Types.ObjectId().toString();
const mentor = { _id: id(), role: "Alumni", verified: true };
const student = { _id: id(), role: "Junior Student", name: "Student" };
const future = new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 10);
const slotData = () => ({
  _id: id(), mentor: mentor._id, date: future, startTime: "10:00", endTime: "11:00",
  startsAt: new Date(`${future}T04:00:00Z`), endsAt: new Date(`${future}T05:00:00Z`), status: "available"
});
const bookingData = () => {
  const slot = slotData();
  return { _id: id(), slot: slot._id, mentor: mentor._id, mentee: student._id,
    sessionDate: slot.date, startTime: slot.startTime, endTime: slot.endTime,
    startsAt: slot.startsAt, endsAt: slot.endsAt, status: "confirmed" };
};
const invoke = async (handler, req) => {
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await handler(req, res);
  return res;
};

test("Sessions: every availability, booking and notification route requires JWT", () => {
  for (const name of ["availabilityRoutes", "sessionBookingRoutes", "notificationRoutes"]) {
    assert.equal(require(`../routes/${name}`).stack[0].handle, protect);
  }
});

test("Sessions: only verified mentors create, list or delete availability", async () => {
  for (const user of [student, { ...mentor, verified: false }]) {
    for (const handler of [availability.createAvailability, availability.getMyAvailability, availability.deleteAvailability]) {
      assert.equal((await invoke(handler, { user, body: {}, params: {} })).statusCode, 403);
    }
  }
});

test("Sessions: invalid calendar dates, past times and reversed ranges are rejected", async () => {
  for (const body of [{}, { date: "2099-02-30", startTime: "10:00", endTime: "11:00" },
    { date: future, startTime: "25:00", endTime: "26:00" },
    { date: future, startTime: "11:00", endTime: "10:00" },
    { date: "2000-01-01", startTime: "10:00", endTime: "11:00" }]) {
    assert.equal((await invoke(availability.createAvailability, { user: mentor, body })).statusCode, 400);
  }
});

test("Sessions: availability preserves Dhaka timestamps and rejects overlapping slots", async t => {
  const lookup = t.mock.method(Slot, "findOne", async filter => {
    assert.equal(filter.mentor, mentor._id);
    assert.deepEqual(filter.startTime, { $lt: "11:00" });
    assert.deepEqual(filter.endTime, { $gt: "10:00" });
    return null;
  });
  t.mock.method(Slot, "create", async data => {
    const doc = new Slot(data);
    await doc.validate();
    assert.equal(doc.startsAt.toISOString(), `${future}T04:00:00.000Z`);
    return doc;
  });
  const req = { user: mentor, body: { date: future, startTime: "10:00", endTime: "11:00" } };
  assert.equal((await invoke(availability.createAvailability, req)).statusCode, 201);
  lookup.mock.mockImplementation(async () => ({ _id: id() }));
  assert.equal((await invoke(availability.createAvailability, req)).statusCode, 409);
});

test("Sessions: availability lists require a verified mentor and future unbooked slots", async t => {
  t.mock.method(User, "findOne", filter => {
    assert.equal(filter.verified, true);
    return { select: async () => mentor };
  });
  t.mock.method(Slot, "find", filter => {
    assert.equal(filter.mentor, mentor._id);
    assert.equal(filter.status, "available");
    assert.ok(filter.startsAt.$gt instanceof Date);
    return { sort: async () => [] };
  });
  assert.equal((await invoke(availability.getMentorAvailability, { params: { mentorId: mentor._id } })).statusCode, 200);
  assert.equal((await invoke(availability.getMentorAvailability, { params: { mentorId: "invalid" } })).statusCode, 400);
});

test("Sessions: deleting availability enforces ownership and blocks booked slots", async t => {
  const slot = slotData();
  let deleted = false;
  slot.deleteOne = async () => { deleted = true; };
  const find = t.mock.method(Slot, "findOne", async filter => {
    assert.deepEqual(filter, { _id: slot._id, mentor: mentor._id });
    return slot;
  });
  const req = { user: mentor, params: { id: slot._id } };
  slot.status = "booked";
  assert.equal((await invoke(availability.deleteAvailability, req)).statusCode, 409);
  assert.equal(deleted, false);
  slot.status = "available";
  assert.equal((await invoke(availability.deleteAvailability, req)).statusCode, 200);
  assert.equal(deleted, true);
  find.mock.mockImplementation(async () => null);
  assert.equal((await invoke(availability.deleteAvailability, req)).statusCode, 404);
});

test("Sessions: booking rejects non-students, invalid IDs and already reserved slots", async t => {
  assert.equal((await invoke(sessions.bookSession, { user: mentor, body: {} })).statusCode, 403);
  assert.equal((await invoke(sessions.bookSession, { user: student, body: { slotId: "bad" } })).statusCode, 400);
  t.mock.method(Slot, "findOneAndUpdate", async () => null);
  assert.equal((await invoke(sessions.bookSession, { user: student, body: { slotId: id() } })).statusCode, 409);
});

test("Sessions: booking atomically reserves a future slot and notifies both participants", async t => {
  const slot = slotData();
  t.mock.method(Slot, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(filter._id, slot._id);
    assert.equal(filter.status, "available");
    assert.ok(filter.startsAt.$gt instanceof Date);
    assert.deepEqual(update.$set, { status: "booked", bookedBy: student._id });
    assert.equal(options.new, true);
    return slot;
  });
  t.mock.method(User, "findOne", async filter => { assert.equal(filter.verified, true); return mentor; });
  t.mock.method(Booking, "create", async data => { const doc = new Booking(data); await doc.validate(); return doc; });
  t.mock.method(Notification, "insertMany", async docs => {
    assert.deepEqual(docs.map(doc => doc.user), [mentor._id, student._id]);
    assert.ok(docs.every(doc => doc.type === "booking"));
  });
  const res = await invoke(sessions.bookSession, { user: student, body: { slotId: slot._id } });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.booking.status, "confirmed");
  assert.ok(Booking.schema.indexes().some(([keys, options]) => keys.slot && options.unique && options.partialFilterExpression.status === "confirmed"));
});

test("Sessions: failed booking releases only the caller's reservation", async t => {
  const slot = slotData();
  t.mock.method(Slot, "findOneAndUpdate", async () => slot);
  t.mock.method(User, "findOne", async () => mentor);
  t.mock.method(Booking, "create", async () => { throw Object.assign(new Error("duplicate"), { code: 11000 }); });
  const release = t.mock.method(Slot, "updateOne", async (filter, update) => {
    assert.deepEqual(filter, { _id: slot._id, status: "booked", bookedBy: student._id });
    assert.deepEqual(update.$set, { status: "available", bookedBy: null });
  });
  t.mock.method(console, "error", () => {});
  assert.equal((await invoke(sessions.bookSession, { user: student, body: { slotId: slot._id } })).statusCode, 409);
  assert.equal(release.mock.callCount(), 1);
});

test("Sessions: student and mentor booking lists filter by authenticated owner", async t => {
  const filters = [];
  t.mock.method(Booking, "find", filter => { filters.push(filter); return { populate: () => ({ sort: async () => [] }) }; });
  assert.equal((await invoke(sessions.getMyBookings, { user: student })).statusCode, 200);
  assert.equal((await invoke(sessions.getMentorBookings, { user: mentor })).statusCode, 200);
  assert.deepEqual(filters, [{ mentee: student._id }, { mentor: mentor._id }]);
  assert.equal((await invoke(sessions.getMentorBookings, { user: student })).statusCode, 403);
});

test("Sessions: meeting links reject unauthorized users and unsafe URL schemes", async () => {
  assert.equal((await invoke(sessions.addMeetingLink, { user: student })).statusCode, 403);
  for (const meetingLink of ["", "bad", "javascript:alert(1)", "ftp://example.test"]) {
    assert.equal((await invoke(sessions.addMeetingLink, { user: mentor, params: { id: id() }, body: { meetingLink } })).statusCode, 400);
  }
});

test("Sessions: meeting links save only on the mentor's confirmed booking", async t => {
  const booking = bookingData();
  let saved = false;
  booking.save = async () => { saved = true; };
  const lookup = t.mock.method(Booking, "findOne", async filter => {
    assert.deepEqual(filter, { _id: booking._id, mentor: mentor._id, status: "confirmed" });
    return booking;
  });
  t.mock.method(Notification, "create", async data => { assert.equal(data.user, student._id); assert.equal(data.type, "meeting_link"); });
  const req = { user: mentor, params: { id: booking._id }, body: { meetingLink: "https://example.test/meeting" } };
  assert.equal((await invoke(sessions.addMeetingLink, req)).statusCode, 200);
  assert.equal(saved, true);
  assert.equal(booking.meetingLink, req.body.meetingLink);
  lookup.mock.mockImplementation(async () => null);
  assert.equal((await invoke(sessions.addMeetingLink, req)).statusCode, 404);
});

test("Sessions: cancellation requires a participant, persists status, releases slot and notifies", async t => {
  const booking = bookingData();
  booking.save = async () => {};
  const lookup = t.mock.method(Booking, "findOne", async filter => {
    assert.deepEqual(filter.$or, [{ mentee: student._id }, { mentor: student._id }]);
    assert.equal(filter.status, "confirmed");
    return booking;
  });
  t.mock.method(Slot, "updateOne", async (filter, update) => {
    assert.equal(filter.bookedBy, student._id);
    assert.equal(update.$set.status, "available");
  });
  t.mock.method(Notification, "create", async data => { assert.equal(data.user, mentor._id); });
  const req = { user: student, params: { id: booking._id } };
  assert.equal((await invoke(sessions.cancelBooking, req)).statusCode, 200);
  assert.equal(booking.status, "cancelled");
  assert.ok(booking.cancelledAt instanceof Date);
  lookup.mock.mockImplementation(async () => null);
  assert.equal((await invoke(sessions.cancelBooking, req)).statusCode, 404);
});

test("Sessions: notifications preserve ownership and do not expose meeting links", async t => {
  t.mock.method(Notification, "find", filter => {
    assert.deepEqual(filter, { user: student._id });
    return { populate: options => {
      assert.equal(options.path, "booking");
      assert.equal(options.select.split(/\s+/).includes("meetingLink"), false);
      return { sort: () => ({ limit: async () => [] }) };
    } };
  });
  t.mock.method(Notification, "countDocuments", async filter => { assert.deepEqual(filter, { user: student._id, isRead: false }); return 0; });
  assert.equal((await invoke(notifications.getNotifications, { user: student })).statusCode, 200);
  t.mock.method(Notification, "findOneAndUpdate", async (filter, update) => {
    assert.equal(filter.user, student._id);
    assert.equal(update.$set.isRead, true);
    assert.ok(update.$set.readAt instanceof Date);
    return null;
  });
  assert.equal((await invoke(notifications.markNotificationRead, { user: student, params: { id: id() } })).statusCode, 404);
});

test("Sessions: reminders use the 15-minute window and claim each booking once", async t => {
  let tick;
  const task = {};
  t.mock.method(cron, "schedule", (schedule, handler) => { assert.equal(schedule, "* * * * *"); tick = handler; return task; });
  t.mock.method(console, "log", () => {});
  const booking = bookingData();
  t.mock.method(Booking, "find", filter => {
    assert.equal(filter.status, "confirmed");
    assert.equal(filter.reminderSent, false);
    assert.equal(filter.startsAt.$lte - filter.startsAt.$gt, 15 * 60 * 1000);
    return { select: async () => [booking] };
  });
  let claimed = false;
  t.mock.method(Booking, "updateOne", async (filter, update) => {
    assert.equal(filter.reminderSent, false);
    assert.equal(update.$set.reminderSent, true);
    const modifiedCount = claimed ? 0 : 1;
    claimed = true;
    return { modifiedCount };
  });
  const send = t.mock.method(Notification, "insertMany", async docs => {
    assert.deepEqual(docs.map(doc => doc.user), [student._id, mentor._id]);
    assert.ok(docs.every(doc => doc.type === "reminder"));
  });
  assert.equal(startReminderService(), task);
  await tick();
  await tick();
  assert.equal(send.mock.callCount(), 1);
});

test("Sessions: failed reminder notification resets its claim for retry", async t => {
  let tick;
  t.mock.method(cron, "schedule", (_, handler) => { tick = handler; });
  t.mock.method(console, "log", () => {});
  t.mock.method(console, "error", () => {});
  const booking = bookingData();
  t.mock.method(Booking, "find", () => ({ select: async () => [booking] }));
  const updates = [];
  t.mock.method(Booking, "updateOne", async (_, update) => { updates.push(update.$set.reminderSent); return { modifiedCount: 1 }; });
  t.mock.method(Notification, "insertMany", async () => { throw new Error("Notification unavailable"); });
  startReminderService();
  await tick();
  assert.deepEqual(updates, [true, false]);
});
