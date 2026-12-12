
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  bookSession,
  getMyBookings,
  getMentorBookings,
  addMeetingLink,
  deleteMeetingLink,
  cancelBooking
} = require("../controllers/sessionBookingController");

router.use(protect);

router.post("/book", bookSession);

router.get("/my-bookings", getMyBookings);

router.get("/mentor-bookings", getMentorBookings);

router.put("/:id/meeting-link", addMeetingLink);

router.delete("/:id/meeting-link", deleteMeetingLink);

router.put("/:id/cancel", cancelBooking);

module.exports = router;
