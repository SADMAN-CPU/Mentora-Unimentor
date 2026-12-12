
const mongoose = require("mongoose");

// ========================================
// CAREER JOURNEY SCHEMA
// ========================================

const careerJourneySchema = new mongoose.Schema(
  {
    stage: {
      type: String,
      enum: [
        "University",
        "Internship",
        "Job",
        "Current Role"
      ],
      required: true
    },

    organization: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },

    role: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },

    startYear: {
      type: Number,
      default: null,
      min: 1950
    },

    endYear: {
      type: Number,
      default: null,
      min: 1950
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300
    }
  },
  {
    _id: true
  }
);


// ========================================
// MENTOR PROFILE SCHEMA
// ========================================

const mentorProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    department: {
      type: String,
      required: true,
      trim: true
    },

    skills: {
      type: [String],
      default: []
    },

    company: {
      type: String,
      default: "",
      trim: true
    },

    expertise: {
      type: String,
      default: "",
      trim: true
    },

    careerTrack: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100
    },

    weeklyAvailability: [
      {
        day: {
          type: String,
          enum: [
            "Saturday",
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday"
          ]
        },

        startTime: {
          type: String
        },

        endTime: {
          type: String
        }
      }
    ],

    // Career Journey for Alumni and Industry Expert
    careerJourney: {
      type: [careerJourneySchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  "MentorProfile",
  mentorProfileSchema
);
