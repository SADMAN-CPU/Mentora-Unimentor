
const express = require("express");
const router = express.Router();

const {
  sendRequest,
  getMyRequests,
  getReceivedRequests,
  acceptRequest,
  declineRequest,
  suggestMentor,
  forwardRequest
} = require("../controllers/mentorshipRequestController");

const {
  getMentors
} = require("../controllers/mentorSearchController");

const authMiddleware = require("../middleware/authMiddleware");

// All mentorship routes require login
router.use(authMiddleware);

// Mentor directory with search and filters
router.get("/mentors", getMentors);

// Junior routes
router.post("/", sendRequest);
router.get("/my", getMyRequests);
router.post("/:id/forward", forwardRequest);

// Mentor routes
router.get("/received", getReceivedRequests);
router.put("/:id/accept", acceptRequest);
router.put("/:id/decline", declineRequest);
router.put("/:id/suggest", suggestMentor);

module.exports = router;
