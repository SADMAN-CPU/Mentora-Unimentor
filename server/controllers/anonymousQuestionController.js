
const mongoose = require("mongoose");
const AnonymousQuestion = require("../models/AnonymousQuestion");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const QUESTION_CATEGORIES = [
  "Academic",
  "Career",
  "Personal",
  "Other"
];

const isVerifiedMentor = (user) =>
  Boolean(user) &&
  MENTOR_ROLES.includes(user.role) &&
  user.verified === true;

// Public response: never expose student or mentor IDs.
const toPublicQuestion = (question) => ({
  _id: question._id,
  question: question.question,
  category: question.category,
  status: question.status,
  answer: question.answerText
    ? {
        text: question.answerText,
        answeredAt: question.answeredAt
      }
    : null,
  createdAt: question.createdAt
});

// Junior Student posts a question.
exports.createQuestion = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can post anonymous questions."
      });
    }

    const question =
      typeof req.body.question === "string"
        ? req.body.question.trim()
        : "";

    const category = req.body.category || "Other";

    if (question.length < 10 || question.length > 2000) {
      return res.status(400).json({
        message: "Question must be between 10 and 2000 characters."
      });
    }

    if (!QUESTION_CATEGORIES.includes(category)) {
      return res.status(400).json({
        message: "Please choose a valid question category."
      });
    }

    const createdQuestion = await AnonymousQuestion.create({
      questioner: req.user._id,
      question,
      category
    });

    return res.status(201).json({
      success: true,
      message: "Your anonymous question has been posted.",
      question: toPublicQuestion(createdQuestion)
    });

  } catch (error) {
    console.error("Create Anonymous Question Error:", error);

    return res.status(500).json({
      message: "Unable to post your question right now."
    });
  }
};

// Junior Student sees only their own questions.
exports.getMyQuestions = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can view their own questions."
      });
    }

    const questions = await AnonymousQuestion.find({
      questioner: req.user._id
    })
      .select("question category status answerText answeredAt createdAt")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      count: questions.length,
      questions: questions.map(toPublicQuestion)
    });

  } catch (error) {
    console.error("Get My Anonymous Questions Error:", error);

    return res.status(500).json({
      message: "Unable to load your questions right now."
    });
  }
};

// Verified mentors see unanswered questions.
exports.getOpenQuestions = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can view anonymous questions."
      });
    }

    const questions = await AnonymousQuestion.find({
      status: "Open"
    })
      .select("question category status createdAt")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      count: questions.length,
      questions: questions.map(toPublicQuestion)
    });

  } catch (error) {
    console.error("Get Open Anonymous Questions Error:", error);

    return res.status(500).json({
      message: "Unable to load anonymous questions right now."
    });
  }
};

// Verified mentor answers a question.
exports.answerQuestion = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can answer anonymous questions."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid question ID."
      });
    }

    const answerText =
      typeof req.body.answer === "string"
        ? req.body.answer.trim()
        : "";

    if (answerText.length < 5 || answerText.length > 2000) {
      return res.status(400).json({
        message: "Answer must be between 5 and 2000 characters."
      });
    }

    const updatedQuestion =
      await AnonymousQuestion.findOneAndUpdate(
        {
          _id: req.params.id,
          status: "Open"
        },
        {
          $set: {
            answerText,
            answeredBy: req.user._id,
            answeredAt: new Date(),
            status: "Answered"
          }
        },
        {
          new: true,
          runValidators: true
        }
      ).select(
        "question category status answerText answeredAt createdAt"
      );

    if (!updatedQuestion) {
      return res.status(404).json({
        message: "This question is no longer open or does not exist."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Your answer has been submitted.",
      question: toPublicQuestion(updatedQuestion)
    });

  } catch (error) {
    console.error("Answer Anonymous Question Error:", error);

    return res.status(500).json({
      message: "Unable to submit your answer right now."
    });
  }
};
