
const mongoose = require("mongoose");

const availabilitySlotSchema = new mongoose.Schema(
  {
    mentor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },

    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
    },

    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/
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

    status: {
      type: String,
      enum: ["available", "booked", "unavailable"],
      default: "available",
      index: true
    },

    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  { timestamps: true }
);

availabilitySlotSchema.index({
  mentor: 1,
  date: 1,
  startTime: 1,
  endTime: 1
});

module.exports = mongoose.model(
  "AvailabilitySlot",
  availabilitySlotSchema
);
