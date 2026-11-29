const express = require("express");
const router = express.Router();

const {
  getMentors,
  sendRequest,
  getMyRequests,
  getReceivedRequests,
  acceptRequest,
  declineRequest,
  suggestMentor
} = require("../controllers/mentorshipRequestController");

const authMiddleware = require("../middleware/authMiddleware");

// All routes require login
router.use(authMiddleware);

// Mentor directory
router.get("/mentors", getMentors);

// Junior routes
router.post("/", sendRequest);
router.get("/my", getMyRequests);

// Mentor routes
router.get("/received", getReceivedRequests);

router.put("/:id/accept", acceptRequest);
router.put("/:id/decline", declineRequest);
router.put("/:id/suggest", suggestMentor);

module.exports = router;