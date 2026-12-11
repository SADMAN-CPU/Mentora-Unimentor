
const User = require("../models/User");
const MentorProfile = require("../models/MentorProfile");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const WEEKDAYS = [
  "Saturday",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday"
];

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.getMentors = async (req, res) => {
  try {
    const queryKeys = [
      "department",
      "skill",
      "company",
      "careerTrack",
      "mentorType",
      "availabilityDay",
      "availabilityStartTime",
      "availabilityEndTime"
    ];

    // Validate query parameter types
    for (const key of queryKeys) {
      if (
        req.query[key] !== undefined &&
        typeof req.query[key] !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${key} filter.`
        });
      }
    }

    const department = (req.query.department || "").trim();
    const skill = (req.query.skill || "").trim();
    const company = (req.query.company || "").trim();
    const careerTrack = (req.query.careerTrack || "").trim();
    const mentorType = (req.query.mentorType || "").trim();

    const availabilityDay =
      (req.query.availabilityDay || "").trim();

    const availabilityStartTime =
      (req.query.availabilityStartTime || "").trim();

    const availabilityEndTime =
      (req.query.availabilityEndTime || "").trim();

    // Search text validation
    for (const [key, value] of Object.entries({
      department,
      skill,
      company,
      careerTrack
    })) {
      if (value.length > 100) {
        return res.status(400).json({
          success: false,
          message: `${key} filter must not exceed 100 characters.`
        });
      }
    }

    // Mentor type validation
    if (mentorType && !MENTOR_ROLES.includes(mentorType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mentor type."
      });
    }

    // Availability day validation
    if (availabilityDay && !WEEKDAYS.includes(availabilityDay)) {
      return res.status(400).json({
        success: false,
        message: "Invalid availability day."
      });
    }

    const hasStartTime = Boolean(availabilityStartTime);
    const hasEndTime = Boolean(availabilityEndTime);

    if (hasStartTime !== hasEndTime) {
      return res.status(400).json({
        success: false,
        message: "Provide both availability start time and end time."
      });
    }

    if (hasStartTime) {
      if (!availabilityDay) {
        return res.status(400).json({
          success: false,
          message: "Select an availability day when filtering by time."
        });
      }

      if (
        !TIME_PATTERN.test(availabilityStartTime) ||
        !TIME_PATTERN.test(availabilityEndTime) ||
        availabilityStartTime >= availabilityEndTime
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid availability time range."
        });
      }
    }

    // Only verified mentors can appear
    const pipeline = [
      {
        $match: {
          role: mentorType || { $in: MENTOR_ROLES },
          verified: true
        }
      },

      // Join User with MentorProfile
      {
        $lookup: {
          from: MentorProfile.collection.name,
          localField: "_id",
          foreignField: "userId",
          as: "mentorProfile"
        }
      },

      {
        $unwind: {
          path: "$mentorProfile",
          preserveNullAndEmptyArrays: true
        }
      },

      // Combine duplicate department and skills sources
      {
        $addFields: {
          directoryDepartment: {
            $cond: [
              {
                $ne: [
                  { $ifNull: ["$mentorProfile.department", ""] },
                  ""
                ]
              },
              "$mentorProfile.department",
              { $ifNull: ["$department", ""] }
            ]
          },

          directorySkills: {
            $setUnion: [
              { $ifNull: ["$skills", []] },
              { $ifNull: ["$mentorProfile.skills", []] }
            ]
          }
        }
      }
    ];

    const matchConditions = {};

    // Department filter
    if (department) {
      matchConditions.directoryDepartment = {
        $regex: escapeRegex(department),
        $options: "i"
      };
    }

    // Company filter
    if (company) {
      matchConditions["mentorProfile.company"] = {
        $regex: escapeRegex(company),
        $options: "i"
      };
    }

    // Career track filter
    if (careerTrack) {
      matchConditions["mentorProfile.careerTrack"] = {
        $regex: escapeRegex(careerTrack),
        $options: "i"
      };
    }

    // Skills filter (comma-separated, any matching skill)
    const requestedSkills = skill
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (requestedSkills.length > 0) {
      matchConditions.directorySkills = {
        $in: requestedSkills.map(
          (item) => new RegExp(escapeRegex(item), "i")
        )
      };
    }

    // Availability filter
    if (availabilityDay || hasStartTime) {
      const slotConditions = {};

      if (availabilityDay) {
        slotConditions.day = availabilityDay;
      }

      if (hasStartTime) {
        slotConditions.startTime = {
          $lt: availabilityEndTime
        };

        slotConditions.endTime = {
          $gt: availabilityStartTime
        };
      }

      matchConditions["mentorProfile.weeklyAvailability"] = {
        $elemMatch: slotConditions
      };
    }

    if (Object.keys(matchConditions).length > 0) {
      pipeline.push({
        $match: matchConditions
      });
    }

    // Return only required public mentor information
    pipeline.push(
      {
        $project: {
          _id: 1,
          name: 1,
          role: 1,
          verified: 1,
          department: "$directoryDepartment",
          skills: "$directorySkills",

          company: {
            $ifNull: ["$mentorProfile.company", ""]
          },

          expertise: {
            $ifNull: ["$mentorProfile.expertise", ""]
          },

          careerTrack: {
            $ifNull: ["$mentorProfile.careerTrack", ""]
          },

          weeklyAvailability: {
            $ifNull: ["$mentorProfile.weeklyAvailability", []]
          }
        }
      },

      { $sort: { name: 1 } }
    );

    const mentors = await User.aggregate(pipeline);

    return res.status(200).json({
      success: true,
      count: mentors.length,
      mentors
    });

  } catch (error) {
    console.error("Get Mentors Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to search mentors. Please try again."
    });
  }
};
