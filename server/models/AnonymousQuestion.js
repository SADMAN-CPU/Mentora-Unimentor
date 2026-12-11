
const mongoose = require("mongoose");

const anonymousQuestionSchema = new mongoose.Schema(
  {
    // Private ownership reference. Never expose to mentors.
    questioner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      select: false
    },

    question: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000
    },

    category: {
      type: String,
      enum: ["Academic", "Career", "Personal", "Other"],
      default: "Other",
      required: true
    },

    status: {
      type: String,
      enum: ["Open", "Answered"],
      default: "Open",
      required: true
    },

    answerText: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },

    // Private mentor reference.
    answeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      select: false
    },

    answeredAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

anonymousQuestionSchema.index({ questioner: 1, createdAt: -1 });
anonymousQuestionSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model(
  "AnonymousQuestion",
  anonymousQuestionSchema
);
