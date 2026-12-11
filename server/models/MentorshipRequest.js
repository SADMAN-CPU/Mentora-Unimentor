
const mongoose = require("mongoose");

const mentorshipRequestSchema = new mongoose.Schema(
  {
    junior: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },

    goalStatement: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Accepted",
        "Declined",
        "Suggested",
        "Forwarded"
      ],
      default: "Pending"
    },

    suggestedMentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

mentorshipRequestSchema.index({
  junior: 1,
  mentor: 1,
  status: 1
});

module.exports = mongoose.model(
  "MentorshipRequest",
  mentorshipRequestSchema
);
