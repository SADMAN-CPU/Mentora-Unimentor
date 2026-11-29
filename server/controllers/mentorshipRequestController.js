
const MentorshipRequest = require("../models/MentorshipRequest");
const User = require("../models/User");
const mongoose = require("mongoose");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

// Reusable verified mentor authorization
const isVerifiedMentor = (user) => {
  return (
    MENTOR_ROLES.includes(user.role) &&
    user.verified === true
  );
};


// 1. Find available mentors
exports.getMentors = async (req, res) => {
  try {
    const mentors = await User.find({
      role: { $in: MENTOR_ROLES },
      verified: true
    }).select("-password");

    return res.status(200).json({
      success: true,
      mentors
    });

  } catch (error) {
    console.error("Get Mentors Error:", error);

    return res.status(500).json({
      message: error.message
    });
  }
};


// 2. Junior sends mentorship request
exports.sendRequest = async (req, res) => {
  try {
    let { mentor, reason, goalStatement } = req.body;

    // Only Junior Students can send requests
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can send requests."
      });
    }

    // Validate required fields
    if (
      !mentor ||
      !reason?.trim() ||
      !goalStatement?.trim()
    ) {
      return res.status(400).json({
        message: "Mentor, reason and goal statement are required."
      });
    }

    // Clean mentor ID
    mentor = String(mentor).trim();

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(mentor)) {
      return res.status(400).json({
        message: "Invalid mentor ID."
      });
    }

    // Find verified mentor
    const mentorUser = await User.findOne({
      _id: mentor,
      role: { $in: MENTOR_ROLES },
      verified: true
    });

    if (!mentorUser) {
      return res.status(404).json({
        message: "Verified mentor not found."
      });
    }

    // Prevent self-request
    if (String(mentorUser._id) === String(req.user._id)) {
      return res.status(400).json({
        message: "You cannot send request to yourself."
      });
    }

    // Check duplicate pending request
    const existingRequest = await MentorshipRequest.findOne({
      junior: req.user._id,
      mentor: mentorUser._id,
      status: "Pending"
    });

    if (existingRequest) {
      return res.status(400).json({
        message: "You already have a pending request."
      });
    }

    // Create request
    const request = await MentorshipRequest.create({
      junior: req.user._id,
      mentor: mentorUser._id,
      reason: reason.trim(),
      goalStatement: goalStatement.trim()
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
      .populate("mentor", "name email department")
      .populate("suggestedMentor", "name email department")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      requests
    });

  } catch (error) {
    console.error("Get My Requests Error:", error);

    return res.status(500).json({
      message: error.message
    });
  }
};


// 4. Mentor views received requests
exports.getReceivedRequests = async (req, res) => {
  try {
    // Only verified mentors can view received requests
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
    // Only verified mentors can accept requests
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can accept requests."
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
    // Only verified mentors can decline requests
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can decline requests."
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


// 7. Mentor suggests another mentor
exports.suggestMentor = async (req, res) => {
  try {
    // Only verified mentors can suggest another mentor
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

    // Validate MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(suggestedMentor)) {
      return res.status(400).json({
        message: "Invalid suggested mentor ID."
      });
    }

    // Prevent self-suggestion
    if (String(suggestedMentor) === String(req.user._id)) {
      return res.status(400).json({
        message: "You cannot suggest yourself."
      });
    }

    // Find pending request belonging to this mentor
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

    // Find another verified mentor
    const alternative = await User.findOne({
      _id: suggestedMentor,
      role: { $in: MENTOR_ROLES },
      verified: true
    });

    if (!alternative) {
      return res.status(404).json({
        message: "Suggested mentor not found."
      });
    }

    request.suggestedMentor = alternative._id;
    request.status = "Suggested";

    await request.save();

    return res.status(200).json({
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
