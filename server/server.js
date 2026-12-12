
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const mentorRoutes = require("./routes/mentorRoutes");
const verificationRoutes = require("./routes/verificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const mentorshipRequestRoutes = require("./routes/mentorshipRequestRoutes");
const anonymousQuestionRoutes = require("./routes/anonymousQuestionRoutes");
const availabilityRoutes = require("./routes/availabilityRoutes");
const sessionBookingRoutes = require("./routes/sessionBookingRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const startReminderService = require("./services/reminderService");

const skillRoadmapRoutes = require("./routes/skillRoadmapRoutes");
const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/skill-roadmaps", skillRoadmapRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/mentor", mentorRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/mentorship-requests", mentorshipRequestRoutes);

// Anonymous Q&A API
app.use("/api/anonymous-qa", anonymousQuestionRoutes);

app.use("/api/availability", availabilityRoutes);
app.use("/api/sessions", sessionBookingRoutes);
app.use("/api/notifications", notificationRoutes);
app.get("/", (req, res) => {
  res.send("Mentora Server Running");
});

// Unknown API route
app.use("/api", (req, res) => {
  res.status(404).json({
    message: "API route not found"
  });
});

// Error handler
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "Invalid JSON body"
    });
  }

  console.error(err);

  res.status(500).json({
    message: "Something went wrong"
  });
});

const startServer = async () => {
  await connectDB();

  const PORT = process.env.PORT || 5050;

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);

    startReminderService();
  });
};

startServer();
