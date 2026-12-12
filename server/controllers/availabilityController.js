
const mongoose = require("mongoose");
const AvailabilitySlot = require("../models/AvailabilitySlot");
const User = require("../models/User");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Dhaka";

const isVerifiedMentor = (user) =>
  user &&
  MENTOR_ROLES.includes(user.role) &&
  user.verified === true;

const getZonedParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);

  return Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );
};

const makeDhakaDateTime = (date, time) => {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  return new Date(
    Date.UTC(year, month - 1, day, hour - 6, minute)
  );
};

const isFutureSlot = (date, startTime) => {
  const parts = getZonedParts();

  const today = `${parts.year}-${parts.month}-${parts.day}`;

  return (
    `${date}T${startTime}` >
    `${today}T${parts.hour}:${parts.minute}`
  );
};

// CREATE AVAILABILITY
exports.createAvailability = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can create availability."
      });
    }

    const { date, startTime, endTime } = req.body;

    if (!date || !startTime || !endTime) {
      return res.status(400).json({
        message: "Date, start time and end time are required."
      });
    }

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)
    ) {
      return res.status(400).json({
        message: "Invalid date or time format. Use YYYY-MM-DD and HH:mm."
      });
    }

    const [year, month, day] = date.split("-").map(Number);

    const validDate = new Date(
      Date.UTC(year, month - 1, day)
    );

    if (
      validDate.getUTCFullYear() !== year ||
      validDate.getUTCMonth() !== month - 1 ||
      validDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        message: "Invalid calendar date."
      });
    }

    if (startTime >= endTime) {
      return res.status(400).json({
        message: "End time must be later than start time."
      });
    }

    if (!isFutureSlot(date, startTime)) {
      return res.status(400).json({
        message: "Availability must be in the future (Asia/Dhaka)."
      });
    }

    const startsAt = makeDhakaDateTime(date, startTime);
    const endsAt = makeDhakaDateTime(date, endTime);

    const overlap = await AvailabilitySlot.findOne({
      mentor: req.user._id,
      date,
      status: {
        $in: ["available", "booked"]
      },
      startTime: {
        $lt: endTime
      },
      endTime: {
        $gt: startTime
      }
    });

    if (overlap) {
      return res.status(409).json({
        message: "This time overlaps with an existing slot."
      });
    }

    const slot = await AvailabilitySlot.create({
      mentor: req.user._id,
      date,
      startTime,
      endTime,
      startsAt,
      endsAt
    });

    return res.status(201).json({
      success: true,
      message: "Availability slot created.",
      slot
    });

  } catch (error) {
    console.error("Create Availability Error:", error);

    return res.status(500).json({
      message: "Failed to create availability slot."
    });
  }
};

// VIEW A MENTOR'S AVAILABLE SLOTS
exports.getMentorAvailability = async (req, res) => {
  try {
    const { mentorId } = req.params;

    if (!mongoose.isValidObjectId(mentorId)) {
      return res.status(400).json({
        message: "Invalid mentor ID."
      });
    }

    const mentor = await User.findOne({
      _id: mentorId,
      role: {
        $in: MENTOR_ROLES
      },
      verified: true
    }).select("_id");

    if (!mentor) {
      return res.status(404).json({
        message: "Verified mentor not found."
      });
    }

    const slots = await AvailabilitySlot.find({
      mentor: mentorId,
      status: "available",
      startsAt: {
        $gt: new Date()
      }
    }).sort({
      startsAt: 1
    });

    return res.status(200).json({
      success: true,
      count: slots.length,
      slots
    });

  } catch (error) {
    console.error("Get Mentor Availability Error:", error);

    return res.status(500).json({
      message: "Failed to fetch available slots."
    });
  }
};

// VIEW LOGGED-IN MENTOR'S SLOTS
exports.getMyAvailability = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can view their availability."
      });
    }

    const slots = await AvailabilitySlot.find({
      mentor: req.user._id
    }).sort({
      startsAt: 1
    });

    return res.status(200).json({
      success: true,
      count: slots.length,
      slots
    });

  } catch (error) {
    console.error("Get My Availability Error:", error);

    return res.status(500).json({
      message: "Failed to fetch your availability."
    });
  }
};

// DELETE AVAILABILITY
exports.deleteAvailability = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can delete availability."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid slot ID."
      });
    }

    const slot = await AvailabilitySlot.findOne({
      _id: req.params.id,
      mentor: req.user._id
    });

    if (!slot) {
      return res.status(404).json({
        message: "Availability slot not found."
      });
    }

    if (slot.status !== "available") {
      return res.status(409).json({
        message: "A booked or unavailable slot cannot be deleted."
      });
    }

    await slot.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Availability slot deleted."
    });

  } catch (error) {
    console.error("Delete Availability Error:", error);

    return res.status(500).json({
      message: "Failed to delete availability slot."
    });
  }
};
