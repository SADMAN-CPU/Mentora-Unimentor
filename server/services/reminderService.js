
const cron = require("node-cron");

const SessionBooking = require("../models/SessionBooking");
const Notification = require("../models/Notification");

const startReminderService = () => {
  const task = cron.schedule("* * * * *", async () => {
    try {
      const now = new Date();

      const reminderWindowEnd = new Date(
        now.getTime() + 15 * 60 * 1000
      );

      const upcoming = await SessionBooking.find({
        status: "confirmed",
        reminderSent: false,
        startsAt: {
          $gt: now,
          $lte: reminderWindowEnd
        }
      }).select(
        "_id mentee mentor sessionDate startTime"
      );

      for (const session of upcoming) {
        // Prevent duplicate reminders.
        const claimed = await SessionBooking.updateOne(
          {
            _id: session._id,
            status: "confirmed",
            reminderSent: false
          },
          {
            $set: {
              reminderSent: true
            }
          }
        );

        if (claimed.modifiedCount !== 1) {
          continue;
        }

        try {
          await Notification.insertMany([
            {
              user: session.mentee,
              message: `Reminder: your mentorship session starts in about 15 minutes (${session.sessionDate} at ${session.startTime}).`,
              type: "reminder",
              booking: session._id
            },
            {
              user: session.mentor,
              message: `Reminder: your mentorship session starts in about 15 minutes (${session.sessionDate} at ${session.startTime}).`,
              type: "reminder",
              booking: session._id
            }
          ]);

        } catch (notificationError) {
          await SessionBooking.updateOne(
            {
              _id: session._id
            },
            {
              $set: {
                reminderSent: false
              }
            }
          );

          throw notificationError;
        }
      }

    } catch (error) {
      console.error("Session Reminder Error:", error);
    }
  });

  console.log(
    "Session reminder service started (15-minute in-app reminders)."
  );

  return task;
};

module.exports = startReminderService;
