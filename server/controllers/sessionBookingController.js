
const mongoose = require("mongoose");

const AvailabilitySlot = require("../models/AvailabilitySlot");
const SessionBooking = require("../models/SessionBooking");
const Notification = require("../models/Notification");
const User = require("../models/User");

const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

const isVerifiedMentor = (user) =>
  user &&
  MENTOR_ROLES.includes(user.role) &&
  user.verified === true;


// BOOK SESSION
exports.bookSession = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can book sessions."
      });
    }

    const slotId = req.body.slotId || req.body.slot;

    if (!mongoose.isValidObjectId(slotId)) {
      return res.status(400).json({
        message: "A valid slotId is required."
      });
    }

    const slot = await AvailabilitySlot.findOneAndUpdate(
      {
        _id: slotId,
        status: "available",
        startsAt: { $gt: new Date() }
      },
      {
        $set: {
          status: "booked",
          bookedBy: req.user._id
        }
      },
      { new: true }
    );

    if (!slot) {
      return res.status(409).json({
        message: "This slot is no longer available. Please choose another slot."
      });
    }

    try {
      const mentor = await User.findOne({
        _id: slot.mentor,
        role: { $in: MENTOR_ROLES },
        verified: true
      });

      if (!mentor) {
        await AvailabilitySlot.updateOne(
          {
            _id: slot._id,
            status: "booked",
            bookedBy: req.user._id
          },
          {
            $set: {
              status: "available",
              bookedBy: null
            }
          }
        );

        return res.status(404).json({
          message: "Verified mentor not found."
        });
      }

      const booking = await SessionBooking.create({
        mentee: req.user._id,
        mentor: mentor._id,
        slot: slot._id,
        sessionDate: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt
      });

      try {
        await Notification.insertMany([
          {
            user: mentor._id,
            message: `${req.user.name} booked a mentorship session for ${slot.date} at ${slot.startTime}.`,
            type: "booking",
            booking: booking._id
          },
          {
            user: req.user._id,
            message: `Your mentorship session is confirmed for ${slot.date} at ${slot.startTime}.`,
            type: "booking",
            booking: booking._id
          }
        ]);
      } catch (notificationError) {
        console.error("Booking Notification Error:", notificationError);
      }

      return res.status(201).json({
        success: true,
        message: "Session booked successfully.",
        booking
      });

    } catch (createError) {
      await AvailabilitySlot.updateOne(
        {
          _id: slot._id,
          status: "booked",
          bookedBy: req.user._id
        },
        {
          $set: {
            status: "available",
            bookedBy: null
          }
        }
      );

      throw createError;
    }

  } catch (error) {
    console.error("Book Session Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This slot already has a booking."
      });
    }

    return res.status(500).json({
      message: "Failed to book session."
    });
  }
};


// VIEW MENTEE BOOKINGS
exports.getMyBookings = async (req, res) => {
  try {
    if (req.user.role !== "Junior Student") {
      return res.status(403).json({
        message: "Only Junior Students can view mentee bookings."
      });
    }

    const sessions = await SessionBooking.find({
      mentee: req.user._id
    })
      .populate("mentor", "name email role department")
      .sort({ startsAt: -1 });

    const now = new Date();

    const updatedSessions = sessions.map((session) => {
      const sessionData = session.toObject();

      const linkAvailableAt =
        new Date(session.startsAt.getTime() - 15 * 60 * 1000);

      // Hide meeting link until 15 minutes before session.
      if (now < linkAvailableAt) {
        sessionData.meetingLink = "";
      }

      return sessionData;
    });

    return res.status(200).json({
      success: true,
      count: updatedSessions.length,
      sessions: updatedSessions
    });

  } catch (error) {
    console.error("Get Mentee Bookings Error:", error);

    return res.status(500).json({
      message: "Failed to fetch your sessions."
    });
  }
};


// VIEW MENTOR BOOKINGS
exports.getMentorBookings = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can view bookings."
      });
    }

    const sessions = await SessionBooking.find({
      mentor: req.user._id
    })
      .populate("mentee", "name email role department")
      .sort({ startsAt: -1 });

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });

  } catch (error) {
    console.error("Get Mentor Bookings Error:", error);

    return res.status(500).json({
      message: "Failed to fetch mentor bookings."
    });
  }
};


// ADD OR UPDATE MEETING LINK
exports.addMeetingLink = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can add meeting links."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid booking ID."
      });
    }

    const { meetingLink } = req.body;

    if (
      typeof meetingLink !== "string" ||
      !meetingLink.trim()
    ) {
      return res.status(400).json({
        message: "Meeting link is required."
      });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(meetingLink.trim());
    } catch {
      return res.status(400).json({
        message: "Enter a valid meeting URL."
      });
    }

    if (
      parsedUrl.protocol !== "https:" &&
      parsedUrl.protocol !== "http:"
    ) {
      return res.status(400).json({
        message: "Meeting link must use HTTP or HTTPS."
      });
    }

    const booking = await SessionBooking.findOne({
      _id: req.params.id,
      mentor: req.user._id,
      status: "confirmed"
    });

    if (!booking) {
      return res.status(404).json({
        message: "Confirmed booking not found."
      });
    }

    booking.meetingLink = parsedUrl.toString();

    await booking.save();

    await Notification.create({
      user: booking.mentee,
      message: "Your mentor added or updated the online meeting link for your session.",
      type: "meeting_link",
      booking: booking._id
    });

    return res.status(200).json({
      success: true,
      message: "Meeting link saved.",
      booking
    });

  } catch (error) {
    console.error("Add Meeting Link Error:", error);

    return res.status(500).json({
      message: "Failed to save meeting link."
    });
  }
};


// DELETE MEETING LINK
exports.deleteMeetingLink = async (req, res) => {
  try {
    if (!isVerifiedMentor(req.user)) {
      return res.status(403).json({
        message: "Only verified mentors can delete meeting links."
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid booking ID."
      });
    }

    // Mentor can delete only their own confirmed booking link.
    const booking = await SessionBooking.findOne({
      _id: req.params.id,
      mentor: req.user._id,
      status: "confirmed"
    });

    if (!booking) {
      return res.status(404).json({
        message: "Confirmed booking not found."
      });
    }

    if (!booking.meetingLink) {
      return res.status(400).json({
        message: "No meeting link to delete."
      });
    }

    booking.meetingLink = "";

    await booking.save();

    try {
      await Notification.create({
        user: booking.mentee,
        message: "Your mentor has removed the meeting link for your session.",
        type: "meeting_link",
        booking: booking._id
      });
    } catch (notificationError) {
      console.error("Delete Link Notification Error:", notificationError);
    }

    return res.status(200).json({
      success: true,
      message: "Meeting link deleted successfully."
    });

  } catch (error) {
    console.error("Delete Meeting Link Error:", error);

    return res.status(500).json({
      message: "Failed to delete meeting link."
    });
  }
};


// CANCEL SESSION
exports.cancelBooking = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid booking ID."
      });
    }

    const booking = await SessionBooking.findOne({
      _id: req.params.id,
      $or: [
        { mentee: req.user._id },
        { mentor: req.user._id }
      ],
      status: "confirmed"
    });

    if (!booking) {
      return res.status(404).json({
        message: "Confirmed booking not found."
      });
    }

    if (booking.startsAt <= new Date()) {
      return res.status(400).json({
        message: "A session that has already started cannot be cancelled."
      });
    }

    booking.status = "cancelled";
    booking.cancelledAt = new Date();

    await booking.save();

    await AvailabilitySlot.updateOne(
      {
        _id: booking.slot,
        status: "booked",
        bookedBy: booking.mentee
      },
      {
        $set: {
          status: "available",
          bookedBy: null
        }
      }
    );

    const recipientId =
      String(req.user._id) === String(booking.mentee)
        ? booking.mentor
        : booking.mentee;

    await Notification.create({
      user: recipientId,
      message: "The other participant cancelled the mentorship session.",
      type: "cancellation",
      booking: booking._id
    });

    return res.status(200).json({
      success: true,
      message: "Session cancelled successfully."
    });

  } catch (error) {
    console.error("Cancel Booking Error:", error);

    return res.status(500).json({
      message: "Failed to cancel session."
    });
  }
};
