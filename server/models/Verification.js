
const mongoose = require("mongoose");

const verificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      required: true
    },

    documentType: {
      type: String,
      enum: [
        "student_id",
        "graduation_record",
        "company_id"
      ],
      required: true
    },

    documentPath: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    },

    adminNote: {
      type: String,
      default: "",
      maxlength: 500
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    reviewedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// One verification record per user.
// Rejected users must reuse their existing record when resubmitting.

module.exports = mongoose.model(
  "Verification",
  verificationSchema
);
