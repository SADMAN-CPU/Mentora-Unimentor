const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    role: {
      type: String,
      enum: [
        "Junior Student",
        "Senior Student",
        "Alumni",
        "Industry Expert",
        "Admin"
      ],
      default: "Junior Student"
    },

    department: {
      type: String,
      default: ""
    },
    skills: {
  type: [String],
  default: []
  },

  interests: {
  type: [String],
  default: []
  },

  careerGoal: {
  type: String,
  // Optional at registration; a selected goal must be non-empty.
  trim: true,
  maxlength: [150, "Career goal must be 150 characters or fewer."],
  validate: {
    validator: value => typeof value === "string" && value.trim().length > 0,
    message: "Please select or enter your career goal."
  }
  },
    verified: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
