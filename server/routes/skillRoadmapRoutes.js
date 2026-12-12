
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createRoadmap,
  getMentorRoadmaps,
  getMyRoadmaps,
  updateMilestoneProgress
} = require("../controllers/skillRoadmapController");

router.use(protect);

router.post("/", createRoadmap);

router.get("/mentor", getMentorRoadmaps);

router.get("/my", getMyRoadmaps);

router.patch(
  "/:roadmapId/milestones/:milestoneId/progress",
  updateMilestoneProgress
);

module.exports = router;
