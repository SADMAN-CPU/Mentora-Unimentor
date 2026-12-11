
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  createQuestion,
  getMyQuestions,
  getOpenQuestions,
  answerQuestion
} = require("../controllers/anonymousQuestionController");

// Every Q&A endpoint requires login.
router.use(authMiddleware);

// Junior Student routes.
router.post("/", createQuestion);
router.get("/mine", getMyQuestions);

// Verified mentor routes.
router.get("/open", getOpenQuestions);
router.put("/:id/answer", answerQuestion);

module.exports = router;
