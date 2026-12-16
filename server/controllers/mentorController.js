
const MentorProfile = require("../models/MentorProfile");
const { validateCareerJourney } = require("../scripts/careerJourney");

// Allowed mentor roles
const mentorRoles = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

// Roles allowed to use Career Journey
const careerJourneyRoles = [
  "Alumni",
  "Industry Expert"
];

// ==========================================
// CREATE MENTOR PROFILE
// ==========================================

const createMentorProfile = async (req, res) => {
  try {
    if (!mentorRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Only mentors can create a mentor profile"
      });
    }

    const {
      department,
      skills = [],
      company = "",
      expertise = "",
      careerTrack = "",
      weeklyAvailability = [],
      careerJourney = []
    } = req.body || {};

    // Basic validation
    if (typeof department !== "string" || !department.trim()) {
      return res.status(400).json({
        message: "Department is required"
      });
    }

    if (
      !Array.isArray(skills) ||
      !Array.isArray(weeklyAvailability) ||
      !Array.isArray(careerJourney) ||
      typeof company !== "string" ||
      typeof expertise !== "string" ||
      typeof careerTrack !== "string"
    ) {
      return res.status(400).json({
        message: "Invalid mentor profile information"
      });
    }

    // Check Career Journey permission
    const canUseCareerJourney = careerJourneyRoles.includes(
      req.user.role
    );

    if (!canUseCareerJourney && careerJourney.length > 0) {
      return res.status(400).json({
        message: "Career Journey is available for Alumni and Industry Expert"
      });
    }

    // Validate Career Journey
    let journeyEntries = [];

    if (canUseCareerJourney) {
      const result = validateCareerJourney(careerJourney);

      if (result.error) {
        return res.status(400).json({
          message: result.error
        });
      }

      journeyEntries = result.entries;
    }

    // Check existing profile
    const existingProfile = await MentorProfile.findOne({
      userId: req.user._id
    });

    if (existingProfile) {
      return res.status(409).json({
        message: "Mentor profile already exists"
      });
    }

    // Create profile
    const profile = await MentorProfile.create({
      userId: req.user._id,
      department: department.trim(),
      skills,
      company: company.trim(),
      expertise: expertise.trim(),
      careerTrack: careerTrack.trim(),
      weeklyAvailability,
      careerJourney: journeyEntries
    });

    return res.status(201).json({
      message: "Mentor profile created successfully",
      profile
    });

  } catch (error) {
    console.error("Create Mentor Profile Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Mentor profile already exists"
      });
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message || "Invalid profile data"
      });
    }

    return res.status(500).json({
      message: "Failed to create mentor profile"
    });
  }
};


// ==========================================
// GET MY MENTOR PROFILE
// ==========================================

const getMyMentorProfile = async (req, res) => {
  try {
    const profile = await MentorProfile.findOne({
      userId: req.user._id
    });

    if (!profile) {
      return res.status(404).json({
        message: "Mentor profile not found"
      });
    }

    return res.status(200).json({
      message: "Mentor profile fetched successfully",
      profile
    });

  } catch (error) {
    console.error("Get Mentor Profile Error:", error);

    return res.status(500).json({
      message: "Failed to fetch mentor profile"
    });
  }
};


// ==========================================
// UPDATE MENTOR PROFILE
// ==========================================

const updateMentorProfile = async (req, res) => {
  try {
    if (!mentorRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Only mentors can update mentor profiles"
      });
    }

    const canUseCareerJourney = careerJourneyRoles.includes(
      req.user.role
    );

    // Allowed fields
    const allowedFields = [
      "department",
      "skills",
      "company",
      "expertise",
      "careerTrack",
      "weeklyAvailability"
    ];

    // Alumni and Industry Expert can update Career Journey
    if (canUseCareerJourney) {
      allowedFields.push("careerJourney");
    }

    const updates = {};

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // Validate department
    if (updates.department !== undefined) {
      if (
        typeof updates.department !== "string" ||
        !updates.department.trim()
      ) {
        return res.status(400).json({
          message: "Department is required"
        });
      }

      updates.department = updates.department.trim();
    }

    // Validate skills
    if (
      updates.skills !== undefined &&
      !Array.isArray(updates.skills)
    ) {
      return res.status(400).json({
        message: "Skills must be an array"
      });
    }

    // Validate company
    if (updates.company !== undefined) {
      if (typeof updates.company !== "string") {
        return res.status(400).json({
          message: "Company must be a string"
        });
      }

      updates.company = updates.company.trim();
    }

    // Validate expertise
    if (updates.expertise !== undefined) {
      if (typeof updates.expertise !== "string") {
        return res.status(400).json({
          message: "Expertise must be a string"
        });
      }

      updates.expertise = updates.expertise.trim();
    }

    // Validate career track
    if (updates.careerTrack !== undefined) {
      if (typeof updates.careerTrack !== "string") {
        return res.status(400).json({
          message: "Career track must be a string"
        });
      }

      updates.careerTrack = updates.careerTrack.trim();
    }

    // Validate weekly availability
    if (
      updates.weeklyAvailability !== undefined &&
      !Array.isArray(updates.weeklyAvailability)
    ) {
      return res.status(400).json({
        message: "Weekly availability must be an array"
      });
    }

    // Validate Career Journey
    if (updates.careerJourney !== undefined) {
      if (!Array.isArray(updates.careerJourney)) {
        return res.status(400).json({
          message: "Career Journey must be an array"
        });
      }

      const result = validateCareerJourney(
        updates.careerJourney
      );

      if (result.error) {
        return res.status(400).json({
          message: result.error
        });
      }

      updates.careerJourney = result.entries;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid fields provided"
      });
    }

    // Find and update using correct userId field
    const updatedProfile = await MentorProfile.findOneAndUpdate(
      {
        userId: req.user._id
      },
      {
        $set: updates
      },
      {
        returnDocument: "after",
        runValidators: true
      }
    );

    if (!updatedProfile) {
      return res.status(404).json({
        message: "Mentor profile not found"
      });
    }

    return res.status(200).json({
      message: "Mentor profile updated successfully",
      profile: updatedProfile
    });

  } catch (error) {
    console.error("Update Mentor Profile Error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        message: error.message || "Invalid profile data"
      });
    }

    return res.status(500).json({
      message: "Failed to update mentor profile"
    });
  }
};


// ==========================================
// GET ALUMNI AND INDUSTRY EXPERT CAREER JOURNEYS
// ==========================================

const getAlumniCareerJourneys = async (req, res) => {
  try {
    const profiles = await MentorProfile.find({
      "careerJourney.0": { $exists: true }
    })
      .populate({
        path: "userId",
        match: {
          role: {
            $in: ["Alumni", "Industry Expert"]
          }
        },
        select: "name department verified"
      })
      .select(
        "userId department company expertise careerJourney"
      )
      .limit(100)
      .lean();

    const alumni = profiles
      .filter((profile) => profile.userId)
      .map((profile) => ({
        id: profile.userId._id,
        name: profile.userId.name,
        verified: Boolean(profile.userId.verified),
        department:
          profile.department ||
          profile.userId.department ||
          "",
        company: profile.company,
        expertise: profile.expertise,
        careerJourney: profile.careerJourney
      }))
      .sort(
        (a, b) =>
          Number(b.verified) - Number(a.verified)
      );

    return res.status(200).json({
      message: "Mentor career journeys fetched successfully",
      count: alumni.length,
      alumni
    });

  } catch (error) {
    console.error("Get Career Journeys Error:", error);

    return res.status(500).json({
      message: "Failed to fetch mentor career journeys"
    });
  }
};


// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  createMentorProfile,
  getMyMentorProfile,
  updateMentorProfile,
  getAlumniCareerJourneys
};
