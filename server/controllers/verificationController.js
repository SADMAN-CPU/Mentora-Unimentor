
const Verification = require("../models/Verification");
const MentorProfile = require("../models/MentorProfile");
const fs = require("fs/promises");

const submitVerification = async (req, res) => {
  const removeUpload = async () => {
    if (req.file?.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }
  };

  try {
    const user = req.user;

    if (!user) {
      await removeUpload();
      return res.status(401).json({
        message: "Please login first"
      });
    }

    // Allowed mentor roles and their required documents
    const allowedDocuments = {
      "Senior Student": "student_id",
      "Alumni": "graduation_record",
      "Industry Expert": "company_id"
    };

    const expectedType = allowedDocuments[user.role];

    if (!expectedType) {
      await removeUpload();
      return res.status(403).json({
        message: "Only mentors can request verification"
      });
    }

    // Validate document type
    const { documentType } = req.body || {};

    if (documentType !== expectedType) {
      await removeUpload();
      return res.status(400).json({
        message: `Document type must be ${expectedType}`
      });
    }

    // Validate uploaded document
    if (!req.file) {
      return res.status(400).json({
        message: "Verification document is required"
      });
    }

    // Check mentor profile
    const mentorProfile = await MentorProfile.findOne({
      userId: user._id
    });

    if (!mentorProfile) {
      await removeUpload();
      return res.status(400).json({
        message: "Please create your mentor profile first"
      });
    }

    // Find previous verification
    const existingRequest = await Verification.findOne({
      userId: user._id
    });

    // Prevent duplicate pending requests
    if (existingRequest?.status === "pending") {
      await removeUpload();
      return res.status(409).json({
        message: "Your verification request is already pending"
      });
    }

    // Prevent resubmission if already approved
    if (existingRequest?.status === "approved") {
      await removeUpload();
      return res.status(409).json({
        message: "Your account is already verified"
      });
    }

    let verification;

    // If previously rejected, allow resubmission
    if (existingRequest?.status === "rejected") {
      const oldDocumentPath = existingRequest.documentPath;

      existingRequest.documentType = documentType;
      existingRequest.documentPath = req.file.path;
      existingRequest.status = "pending";
      existingRequest.adminNote = "";
      existingRequest.reviewedBy = null;
      existingRequest.reviewedAt = null;

      verification = await existingRequest.save();

      // Delete old rejected document after successful update
      if (oldDocumentPath && oldDocumentPath !== req.file.path) {
        await fs.unlink(oldDocumentPath).catch((error) => {
          console.error("Old document cleanup error:", error);
        });
      }

    } else {
      // First-time verification request
      verification = await Verification.create({
        userId: user._id,
        documentType,
        documentPath: req.file.path,
        status: "pending"
      });
    }

    return res.status(201).json({
      message: existingRequest
        ? "Verification resubmitted successfully"
        : "Verification request submitted successfully",

      verification: {
        id: verification._id,
        documentType: verification.documentType,
        status: verification.status
      }
    });

  } catch (error) {
    await removeUpload();

    console.error("Verification Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "A pending verification request already exists"
      });
    }

    return res.status(500).json({
      message: "Failed to submit verification"
    });
  }
};


// Get logged-in mentor's verification status
const getMyVerification = async (req, res) => {
  try {
    const verification = await Verification.findOne({
      userId: req.user._id
    }).select(
      "documentType status adminNote reviewedAt createdAt"
    );

    if (!verification) {
      return res.status(404).json({
        message: "No verification request found"
      });
    }

    return res.status(200).json({
      message: "Verification status fetched successfully",
      verification
    });

  } catch (error) {
    console.error("Verification Error:", error);

    return res.status(500).json({
      message: "Failed to fetch verification status"
    });
  }
};


module.exports = {
  submitVerification,
  getMyVerification
};
