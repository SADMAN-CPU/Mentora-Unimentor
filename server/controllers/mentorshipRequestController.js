
const MentorshipRequest = require("../models/MentorshipRequest");
const User = require("../models/User");
const mongoose = require("mongoose");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const isVerifiedMentor = (user) =>
  MENTOR_ROLES.includes(user.role) &&
  user.verified === true;


// 1. Get verified mentors
exports.getMentors = async (req, res) => {
  try {
    const mentors = await User.find({
      role: { $in: MENTOR_ROLES },
      verified: true
    }).select("-password");

    return res.status(200).json({
      success: true,
      count: mentors.length,
      mentors
    });

  } catch (error) {
    console.error("Get Mentors Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 2. Junior sends request
exports.sendRequest = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can send requests."
      });
    }

    let { mentor, reason, goalStatement, goal } = req.body;

    // Accept goal as an alias for goalStatement
    goalStatement = goalStatement ?? goal;

    if (
      !mentor ||
      typeof reason !== "string" ||
      typeof goalStatement !== "string" ||
      !reason.trim() ||
      !goalStatement.trim()
    ) {
      return res.status(400).json({
        message: "Mentor, reason and goal statement are required."
      });
    }

    mentor = String(mentor).trim();

    if (!mongoose.isValidObjectId(mentor)) {
      return res.status(400).json({
        message: "Invalid mentor ID."
      });
    }

    const mentorUser = await User.findOne({
      _id: mentor,
      role: { $in: MENTOR_ROLES },
      verified: true
    });

    if (!mentorUser) {
      return res.status(404).json({
        message: "Verified mentor not found. Check mentor ID, role and verification status."
      });
    }

    const existingRequest = await MentorshipRequest.findOne({
      junior: req.user._id,
      mentor: mentorUser._id,
      status: "Pending"
    });

    if (existingRequest) {
      return res.status(409).json({
        message: "You already have a pending request."
      });
    }

    const request = await MentorshipRequest.create({
      junior: req.user._id,
      mentor: mentorUser._id,
      reason: reason.trim(),
      goalStatement: goalStatement.trim(),
      status: "Pending"
    });

    return res.status(201).json({
      success: true,
      message: "Mentorship request sent successfully!",
      request
    });

  } catch (error) {
    console.error("Send Request Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 3. Junior views own requests
exports.getMyRequests = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can view their requests."
      });
    }

    const requests = await MentorshipRequest.find({
      junior: req.user._id
    })
      .populate("mentor", "name email department role")
      .populate("suggestedMentor", "name email department role")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });

  } catch (error) {
    console.error("Get My Requests Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 4. Verified mentor views received requests
exports.getReceivedRequests = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can view received requests."
      });
    }

    const requests = await MentorshipRequest.find({
      mentor: req.user._id
    })
      .populate("junior", "name email department")
      .populate("suggestedMentor", "name email department")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests
    });

  } catch (error) {
    console.error("Get Received Requests Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 5. Mentor accepts request
exports.acceptRequest = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can accept requests."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid request ID."
      });
    }

    const request = await MentorshipRequest.findOne({
      _id: req.params.id,
      mentor: req.user._id,
      status: "Pending"
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found."
      });
    }

    request.status = "Accepted";
    await request.save();

    return res.status(200).json({
      success: true,
      message: "Mentorship request accepted!",
      request
    });

  } catch (error) {
    console.error("Accept Request Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 6. Mentor declines request
exports.declineRequest = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can decline requests."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid request ID."
      });
    }

    const request = await MentorshipRequest.findOne({
      _id: req.params.id,
      mentor: req.user._id,
      status: "Pending"
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found."
      });
    }

    request.status = "Declined";
    await request.save();

    return res.status(200).json({
      success: true,
      message: "Mentorship request declined.",
      request
    });

  } catch (error) {
    console.error("Decline Request Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 7. Mentor suggests another verified mentor
exports.suggestMentor = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can suggest another mentor."
      });
    }

    let { suggestedMentor } = req.body;

    if (!suggestedMentor) {
      return res.status(400).json({
        message: "Please select another mentor."
      });
    }

    suggestedMentor = String(suggestedMentor).trim();

    if (!mongoose.isValidObjectId(suggestedMentor)) {
      return res.status(400).json({
        message: "Invalid suggested mentor ID."
      });
    }

    if (String(suggestedMentor) === String(req.user._id)) {
      return res.status(400).json({
        message: "You cannot suggest yourself."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid request ID."
      });
    }

    const request = await MentorshipRequest.findOne({
      _id: req.params.id,
      mentor: req.user._id,
      status: "Pending"
    });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found."
      });
    }

    const alternative = await User.findOne({
      _id: suggestedMentor,
      role: { $in: MENTOR_ROLES },
      verified: true
    });

    if (!alternative) {
      return res.status(404).json({
        message: "Suggested verified mentor not found."
      });
    }

    request.suggestedMentor = alternative._id;
    request.status = "Suggested";

    await request.save();

    return res.status(200).json({
      success: true,
      message: "Another mentor suggested successfully!",
      request
    });

  } catch (error) {
    console.error("Suggest Mentor Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};


// 8. Junior forwards request to suggested mentor
exports.forwardRequest = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can forward requests."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid request ID."
      });
    }

    const originalRequest = await MentorshipRequest.findOne({
      _id: req.params.id,
      junior: req.user._id,
      status: "Suggested"
    });

    if (!originalRequest || !originalRequest.suggestedMentor) {
      return res.status(404).json({
        message: "Suggested request not found."
      });
    }

    const newMentor = await User.findOne({
      _id: originalRequest.suggestedMentor,
      role: { $in: MENTOR_ROLES },
      verified: true
    });

    if (!newMentor) {
      return res.status(404).json({
        message: "Suggested mentor is no longer available or verified."
      });
    }

    const existingRequest = await MentorshipRequest.findOne({
      junior: req.user._id,
      mentor: newMentor._id,
      status: "Pending"
    });

    if (existingRequest) {
      return res.status(409).json({
        message: "You already have a pending request with this mentor."
      });
    }

    const newRequest = await MentorshipRequest.create({
      junior: req.user._id,
      mentor: newMentor._id,
      reason: originalRequest.reason,
      goalStatement: originalRequest.goalStatement,
      status: "Pending"
    });

    originalRequest.status = "Forwarded";
    await originalRequest.save();

    return res.status(201).json({
      success: true,
      message: "Request forwarded to suggested mentor successfully!",
      request: newRequest
    });

  } catch (error) {
    console.error("Forward Request Error:", error);
    return res.status(500).json({
      message: error.message
    });
  }
};
