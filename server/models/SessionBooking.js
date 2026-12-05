
const mongoose = require("mongoose");

const sessionBookingSchema = new mongoose.Schema(
  {
    mentee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    slot: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AvailabilitySlot",
      required: true
    },

    sessionDate: {
      type: String,
      required: true
    },

    startTime: {
      type: String,
      required: true
    },

    endTime: {
      type: String,
      required: true
    },

    startsAt: {
      type: Date,
      required: true,
      index: true
    },

    endsAt: {
      type: Date,
      required: true
    },

    meetingLink: {
      type: String,
      default: "",
      trim: true
    },

    status: {
      type: String,
      enum: ["confirmed", "cancelled", "completed"],
      default: "confirmed",
      index: true
    },

    reminderSent: {
      type: Boolean,
      default: false
    },

    cancelledAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

sessionBookingSchema.index(
  { slot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "confirmed"
    }
  }
);

sessionBookingSchema.index({
  mentor: 1,
  startsAt: 1,
  status: 1
});

sessionBookingSchema.index({
  mentee: 1,
  startsAt: 1,
  status: 1
});

module.exports = mongoose.model(
  "SessionBooking",
  sessionBookingSchema
);
