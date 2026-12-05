
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },

    type: {
      type: String,
      enum: [
        "booking",
        "reminder",
        "cancellation",
        "meeting_link"
      ],
      required: true
    },

    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SessionBooking",
      default: null
    },

    isRead: {
      type: Boolean,
      default: false,
      index: true
    },

    readAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "Notification",
  notificationSchema
);
