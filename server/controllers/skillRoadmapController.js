
const mongoose = require("mongoose");

const SkillRoadmap = require("../models/SkillRoadmap");
const MentorshipRequest = require("../models/MentorshipRequest");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const isVerifiedMentor = user =>
  Boolean(user) &&
  MENTOR_ROLES.includes(user.role) &&
  user.verified === true;

const validateSemesters = input => {
  if (
    !Array.isArray(input) ||
    input.length < 1 ||
    input.length > 12
  ) {
    return { error: "Provide 1–12 semesters." };
  }

  const usedNumbers = new Set();
  const semesters = [];

  for (const semester of input) {
    if (!semester || typeof semester !== "object" || Array.isArray(semester)) {
      return { error: "Invalid semester information." };
    }

    if (!["number", "string"].includes(typeof semester.semesterNumber)) {
      return { error: "Invalid semester number." };
    }
    const number = Number(semester.semesterNumber);
    const title =
      typeof semester.title === "string"
        ? semester.title.trim()
        : "";

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > 12 ||
      !title ||
      title.length > 100 ||
      usedNumbers.has(number)
    ) {
      return { error: "Invalid or duplicate semester information." };
    }

    usedNumbers.add(number);

    if (
      !Array.isArray(semester.milestones) ||
      semester.milestones.length < 1 ||
      semester.milestones.length > 30
    ) {
      return { error: "Each semester needs 1–30 milestones." };
    }

    const milestones = [];

    for (const item of semester.milestones) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        return { error: "Invalid milestone information." };
      }

      const milestoneTitle =
        typeof item.title === "string"
          ? item.title.trim()
          : "";

      if (!milestoneTitle || milestoneTitle.length > 150) {
        return { error: "Every milestone needs a valid title." };
      }

      if (item.description !== undefined &&
          (typeof item.description !== "string" || item.description.trim().length > 1000)) {
        return { error: "Milestone descriptions must be text of 1000 characters or fewer." };
      }

      if (
        item.skills !== undefined &&
        (
          !Array.isArray(item.skills) ||
          item.skills.some(skill => typeof skill !== "string")
        )
      ) {
        return { error: "Milestone skills must be an array of text." };
      }

      let dueDate = null;
      if (item.dueDate !== undefined && item.dueDate !== null && item.dueDate !== "") {
        // Accept calendar dates or UTC ISO dates, rejecting rolled-over dates like February 30.
        if (typeof item.dueDate !== "string" ||
            !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/.test(item.dueDate)) {
          return { error: "Invalid milestone due date." };
        }
        dueDate = new Date(item.dueDate);
        if (Number.isNaN(dueDate.getTime()) ||
            dueDate.toISOString().slice(0, 10) !== item.dueDate.slice(0, 10)) {
          return { error: "Invalid milestone due date." };
        }
      }

      milestones.push({
        title: milestoneTitle,
        description:
          typeof item.description === "string"
            ? item.description.trim()
            : "",
        skills: (item.skills || [])
          .map(skill => skill.trim())
          .filter(Boolean),
        dueDate,
        completed: false,
        completedAt: null
      });
    }

    semesters.push({
      semesterNumber: number,
      title,
      milestones
    });
  }

  semesters.sort(
    (a, b) => a.semesterNumber - b.semesterNumber
  );

  return { semesters };
};

// Mentor creates a roadmap for an accepted student.
exports.createRoadmap = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can assign roadmaps."
      });
    }

    const { mentorshipRequestId, semesters } = req.body || {};

    if (typeof mentorshipRequestId !== "string" || !mongoose.isValidObjectId(mentorshipRequestId)) {
      return res.status(400).json({
        message: "Invalid mentorship request ID."
      });
    }

    const validated = validateSemesters(semesters);

    if (validated.error) {
      return res.status(400).json({
        message: validated.error
      });
    }

    const request = await MentorshipRequest.findOne({
      _id: mentorshipRequestId,
      mentor: req.user._id,
      status: "Accepted"
    }).populate("junior", "name careerGoal");

    if (!request || !request.junior) {
      return res.status(404).json({
        message: "Accepted mentorship relationship not found."
      });
    }

    const existing = await SkillRoadmap.findOne({
      mentorshipRequest: request._id
    });

    if (existing) {
      return res.status(409).json({
        message: "A roadmap already exists for this student."
      });
    }

    const roadmap = await SkillRoadmap.create({
      mentorshipRequest: request._id,
      student: request.junior._id,
      mentor: req.user._id,
      careerGoalSnapshot:
        request.junior.careerGoal || request.goalStatement,
      semesters: validated.semesters
    });

    return res.status(201).json({
      success: true,
      message: "Skill roadmap assigned successfully.",
      roadmap
    });

  } catch (error) {
    console.error("Create Roadmap Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "A roadmap already exists for this request."
      });
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({ message: "Invalid roadmap information." });
    }

    return res.status(500).json({
      message: "Unable to create roadmap."
    });
  }
};

// Mentor views assigned roadmaps.
exports.getMentorRoadmaps = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Verified mentor access required."
      });
    }

    const roadmaps = await SkillRoadmap.find({
      mentor: req.user._id
    })
      .populate("student", "name department careerGoal")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      roadmaps
    });

  } catch (error) {
    return res.status(500).json({
      message: "Unable to load mentor roadmaps."
    });
  }
};

// Junior views own roadmap.
exports.getMyRoadmaps = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only junior students can view roadmaps."
      });
    }

    const roadmaps = await SkillRoadmap.find({
      student: req.user._id
    })
      .populate("mentor", "name role department")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      roadmaps
    });

  } catch (error) {
    return res.status(500).json({
      message: "Unable to load student roadmaps."
    });
  }
};

// Student updates milestone completion.
exports.updateMilestoneProgress = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only students can update their progress."
      });
    }

    const { roadmapId, milestoneId } = req.params;
    const { completed } = req.body || {};

    if (
      !mongoose.isValidObjectId(roadmapId) ||
      !mongoose.isValidObjectId(milestoneId)
    ) {
      return res.status(400).json({
        message: "Invalid roadmap or milestone ID."
      });
    }

    if (typeof completed !== "boolean") {
      return res.status(400).json({
        message: "Completed must be true or false."
      });
    }

    const roadmap = await SkillRoadmap.findOne({
      _id: roadmapId,
      student: req.user._id
    });

    if (!roadmap) {
      return res.status(404).json({
        message: "Your roadmap was not found."
      });
    }

    let targetMilestone = null;

    for (const semester of roadmap.semesters) {
      targetMilestone = semester.milestones.id(milestoneId);
      if (targetMilestone) break;
    }

    if (!targetMilestone) {
      return res.status(404).json({
        message: "Milestone not found."
      });
    }

    targetMilestone.completedAt =
      completed ? (targetMilestone.completedAt || new Date()) : null;
    targetMilestone.completed = completed;

    await roadmap.save();

    return res.status(200).json({
      success: true,
      message: "Progress updated successfully.",
      roadmap
    });

  } catch (error) {
    console.error("Update Progress Error:", error);

    return res.status(500).json({
      message: "Unable to update progress."
    });
  }
};
