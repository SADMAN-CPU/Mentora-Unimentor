
const mongoose = require("mongoose");
const Notification = require("../models/Notification");

// GET USER NOTIFICATIONS
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      user: req.user._id
    })
      .populate({
        path: "booking",
        // Meeting links are released through the session endpoint's time gate.
        select: "sessionDate startTime endTime status"
      })
      .sort({
        createdAt: -1
      })
      .limit(100);

    const unreadCount = await Notification.countDocuments({
      user: req.user._id,
      isRead: false
    });

    return res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      notifications
    });

  } catch (error) {
    console.error("Get Notifications Error:", error);

    return res.status(500).json({
      message: "Failed to fetch notifications."
    });
  }
};

// MARK NOTIFICATION AS READ
exports.markNotificationRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid notification ID."
      });
    }

    const notification = await Notification.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id
      },
      {
        $set: {
          isRead: true,
          readAt: new Date()
        }
      },
      {
        new: true
      }
    );

    if (!notification) {
      return res.status(404).json({
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification
    });

  } catch (error) {
    console.error("Mark Notification Read Error:", error);

    return res.status(500).json({
      message: "Failed to update notification."
    });
  }
};
