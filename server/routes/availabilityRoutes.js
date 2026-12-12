
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createAvailability,
  getMentorAvailability,
  getMyAvailability,
  deleteAvailability
} = require("../controllers/availabilityController");

router.use(protect);

router.get("/my", getMyAvailability);

router.get("/:mentorId", getMentorAvailability);

router.post("/", createAvailability);

router.delete("/:id", deleteAvailability);

module.exports = router;
