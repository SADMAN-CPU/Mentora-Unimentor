
const mongoose = require("mongoose");

const milestoneSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },

  description: {
    type: String,
    default: "",
    trim: true,
    maxlength: 1000
  },

  skills: {
    type: [String],
    default: []
  },

  dueDate: {
    type: Date,
    default: null
  },

  completed: {
    type: Boolean,
    default: false
  },

  completedAt: {
    type: Date,
    default: null
  }
});

const semesterSchema = new mongoose.Schema({
  semesterNumber: {
    type: Number,
    required: true,
    min: 1,
    max: 12,
    validate: {
      validator: Number.isInteger,
      message: "Semester number must be an integer."
    }
  },

  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  milestones: {
    type: [milestoneSchema],
    default: [],
    validate: {
      validator: value => value.length >= 1 && value.length <= 30,
      message: "Each semester needs 1–30 milestones."
    }
  }
});

const skillRoadmapSchema = new mongoose.Schema({
  mentorshipRequest: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "MentorshipRequest",
    required: true,
    unique: true
  },

  student: {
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

  careerGoalSnapshot: {
    type: String,
    default: "",
    trim: true
  },

  semesters: {
    type: [semesterSchema],
    required: true,
    validate: [{
      validator: value =>
        Array.isArray(value) &&
        value.length >= 1 &&
        value.length <= 12,
      message: "A roadmap must contain 1–12 semesters."
    }, {
      validator: value => new Set(value.map(item => item.semesterNumber)).size === value.length,
      message: "Semester numbers must be unique."
    }]
  }
}, {
  timestamps: true
});

module.exports = mongoose.model(
  "SkillRoadmap",
  skillRoadmapSchema
);
